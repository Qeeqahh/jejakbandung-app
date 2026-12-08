// Rencana Perjalanan (Tugas 3): layanan terintegrasi yang menggabungkan
// - katalog dan skor ulasan JejakBandung (API sendiri)
// - waktu tempuh antartempat dari OSRM (API publik)
// - titik belajar sejarah dari LokaCerita (kelompok lain)
// - halte Metro Jabar Trans terdekat dari TransitKu (kelompok lain)
// Itinerary disusun algoritma sendiri (utils/itinerary.js) hanya dari kandidat katalog.
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import Button from '../components/Button';
import Chip from '../components/Chip';
import T from '../components/T';
import { ScreenHeader, SectionTitle } from '../components/Layout';
import { CachedBanner, EmptyView, ErrorView, InlineAlert, LoadingView } from '../components/StateViews';
import { SourceNote } from '../components/PartnerSections';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import PartnerService from '../services/PartnerService';
import { colors, gutter, radius } from '../theme';
import { formatBiaya, formatDurasi, formatRupiah } from '../utils/format';
import { estimateTravelMin, formatJarak, haversineM, inBandung, PUSAT_KOTA } from '../utils/geo';
import { buildItinerary, directionsUrl, formatJam } from '../utils/itinerary';
import { kategoriLabel } from '../utils/labels';

const DAYS = [1, 2, 3];
const BUDGETS = [
  { l: '≤ Rp 100 rb', v: 100000 }, { l: '≤ Rp 300 rb', v: 300000 }, { l: '≤ Rp 500 rb', v: 500000 }, { l: 'Tanpa batas', v: null },
];
const MINAT = ['alam', 'sejarah', 'kafe-foto', 'workshop-budaya', 'hiburan'];
const LEARNING_RADIUS_M = 300;

function Group({ title, children }) {
  return (
    <View style={{ marginTop: 20 }}>
      <T variant="label" style={{ marginBottom: 12 }}>{title}</T>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

async function resolveStart(mode) {
  const center = { id: 'start', lat: PUSAT_KOTA.lat, lng: PUSAT_KOTA.lng, label: PUSAT_KOTA.label };
  if (mode !== 'gps') return { start: center, note: '' };
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return { start: center, note: 'Izin lokasi ditolak, titik awal memakai pusat kota.' };
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const { latitude: lat, longitude: lng } = pos.coords;
    if (!inBandung(lat, lng)) return { start: center, note: 'Posisimu di luar Kota Bandung, titik awal memakai pusat kota.' };
    return { start: { id: 'start', lat, lng, label: 'Lokasi saya' }, note: '' };
  } catch (_) {
    return { start: center, note: 'Lokasi tidak terbaca, titik awal memakai pusat kota.' };
  }
}

export default function PlanScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [days, setDays] = useState(1);
  const [budget, setBudget] = useState(300000);
  const [minat, setMinat] = useState(((user && user.minat) || []).filter((k) => MINAT.includes(k)));
  const [startMode, setStartMode] = useState('center');
  const [state, setState] = useState({ status: 'idle' });

  const toggleMinat = (k) => setMinat((m) => (m.includes(k) ? m.filter((x) => x !== k) : [...m, k]));

  const susun = async () => {
    setState({ status: 'loading' });
    let res;
    try {
      res = await ApiService.getPlaces({ perPage: 100, sort: '-skor_rating,-jumlah_ulasan' });
    } catch (e) {
      setState({ status: 'error', message: e.message });
      return;
    }
    const places = res.items || [];
    const { start, note } = await resolveStart(startMode);

    // Waktu tempuh dari OSRM (satu permintaan matriks untuk titik awal + semua kandidat).
    const points = [start, ...places.map((p) => ({ id: p.id, lat: Number(p.lat), lng: Number(p.lng) }))];
    const matrix = await PartnerService.getTravelMatrix(points);
    const idx = {};
    points.forEach((p, i) => {
      idx[p.id] = i;
    });
    const travelMin = (a, b) => {
      const row = matrix.minutes[idx[a.id]];
      const v = row ? row[idx[b.id]] : undefined;
      return Number.isFinite(v) ? v : estimateTravelMin(a, b);
    };

    const plan = buildItinerary(places, { days, budget, minat, start, travelMin });
    const stops = plan.days.flatMap((d) => d.stops);

    // Data mitra untuk setiap pemberhentian. Bila mitra gagal, rencana tetap tampil.
    const [spotsRes, ...stopRes] = await Promise.allSettled([
      PartnerService.getLearningSpots(),
      ...stops.map((s) => PartnerService.getNearbyStops(Number(s.place.lat), Number(s.place.lng), { radius: 800, limit: 1 })),
    ]);
    const spots = spotsRes.status === 'fulfilled' ? spotsRes.value.items : [];
    const extra = {};
    stops.forEach((s, i) => {
      const lat = Number(s.place.lat);
      const lng = Number(s.place.lng);
      const spot = spots
        .map((sp) => ({ ...sp, distanceM: Math.round(haversineM(lat, lng, sp.lat, sp.lng)) }))
        .filter((sp) => sp.distanceM <= LEARNING_RADIUS_M)
        .sort((a, b) => a.distanceM - b.distanceM)[0];
      const r = stopRes[i];
      const halte = r && r.status === 'fulfilled' ? r.value.items[0] : null;
      extra[s.place.id] = { spot: spot || null, halte: halte || null };
    });
    const transitOk = stopRes.filter((r) => r.status === 'fulfilled');
    const transitSource = !stopRes.length ? 'live'
      : transitOk.length < stopRes.length ? 'error'
        : transitOk.some((r) => r.value.source === 'mock') ? 'mock'
          : transitOk.some((r) => r.value.source === 'cache') ? 'cache' : 'live';

    setState({
      status: 'ok', plan, start, note, extra, cached: !!res._cached, travelSource: matrix.source,
      lokaSource: spotsRes.status === 'fulfilled' ? spotsRes.value.source : 'error',
      transitSource,
    });
  };

  const share = async () => {
    if (state.status !== 'ok') return;
    const lines = [`Rencana Perjalanan JejakBandung (${days} hari)`, `Titik awal: ${state.start.label}`];
    state.plan.days.forEach((d) => {
      lines.push('', `Hari ${d.day}`);
      d.stops.forEach((s) => lines.push(`${formatJam(s.startMin)}  ${s.place.nama}`));
    });
    lines.push('', `Perkiraan biaya: ${formatRupiah(state.plan.totalCost)} per orang`);
    try {
      await Share.share({ message: lines.join('\n') });
    } catch (_) {}
  };

  const empty = state.status === 'ok' && !state.plan.days.some((d) => d.stops.length);

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
      <ScreenHeader eyebrow="Itinerary otomatis" title="Rencana Perjalanan"
        subtitle="Disusun dari tempat berulasan terbaik, dengan waktu tempuh, cerita sejarah, dan halte bus terdekat." />

      <View style={{ paddingHorizontal: gutter }}>
        <Group title="Jumlah hari">
          {DAYS.map((d) => <Chip key={d} label={`${d} hari`} selected={days === d} onPress={() => setDays(d)} testID={`days-${d}`} />)}
        </Group>
        <Group title="Budget per orang">
          {BUDGETS.map((b) => <Chip key={b.l} label={b.l} selected={budget === b.v} onPress={() => setBudget(b.v)} testID={`budget-${b.v}`} />)}
        </Group>
        <Group title="Minat (boleh lebih dari satu)">
          {MINAT.map((k) => <Chip key={k} label={kategoriLabel(k)} selected={minat.includes(k)} onPress={() => toggleMinat(k)} testID={`minat-${k}`} />)}
        </Group>
        <Group title="Titik awal">
          <Chip label="Pusat kota" selected={startMode === 'center'} onPress={() => setStartMode('center')} testID="start-center" />
          <Chip label="Lokasi saya" selected={startMode === 'gps'} onPress={() => setStartMode('gps')} testID="start-gps" />
        </Group>
        <Button title="Susun rencana" icon="sparkles-outline" onPress={susun} loading={state.status === 'loading'}
          style={{ marginTop: 20 }} testID="btn-susun" />
      </View>

      {state.status === 'loading' ? <LoadingView compact label="Menyusun rencana..." /> : null}
      {state.status === 'error' ? <ErrorView compact message={state.message} onRetry={susun} /> : null}
      {empty ? (
        <EmptyView compact title="Belum ada tempat yang cocok" icon="map-outline"
          message="Coba naikkan budget, kurangi minat, atau tambah jumlah hari." />
      ) : null}

      {state.status === 'ok' && !empty ? (
        <View style={{ marginTop: 28 }} testID="plan-result">
          {state.cached ? <CachedBanner /> : null}
          <View style={{ paddingHorizontal: gutter }}>
            {state.note ? <InlineAlert tone="danger" style={{ marginBottom: 12 }}>{state.note}</InlineAlert> : null}
            <SourceNote source={state.lokaSource} provider="LokaCerita" testID="plan-loka-source" />
            <SourceNote source={state.transitSource} provider="TransitKu" testID="plan-transit-source" />
            {state.transitSource === 'error' ? (
              <T variant="small" color="ink3" style={{ marginBottom: 8 }}>Sebagian info halte TransitKu tidak bisa dimuat.</T>
            ) : null}
            <T variant="small" color="ink3" testID="travel-source">
              {state.travelSource === 'osrm'
                ? 'Waktu tempuh dihitung OSRM (rute jalan).'
                : 'Layanan rute tidak terjangkau, waktu tempuh memakai perkiraan jarak.'}
            </T>
            <T variant="body" style={{ marginTop: 8 }}>
              Perkiraan biaya masuk: <T variant="subhead">{formatRupiah(state.plan.totalCost)}</T> per orang
            </T>

            {state.plan.days.map((d) => {
              const url = directionsUrl(state.start, d.stops);
              return (
                <View key={d.day} style={{ marginTop: 24 }}>
                  <SectionTitle action={d.stops.length ? <T variant="small" color="ink3">{formatJam(d.stops[0].startMin)} - {formatJam(d.endMin)}</T> : null}>
                    Hari {d.day}
                  </SectionTitle>
                  {!d.stops.length ? <T variant="body" color="ink2">Tidak ada tempat tersisa yang muat untuk hari ini.</T> : null}
                  {d.stops.map((s) => {
                    const ex = state.extra[s.place.id] || {};
                    return (
                      <Pressable key={s.place.id} onPress={() => navigation.navigate('PlaceDetail', { place: s.place })}
                        accessibilityRole="button" style={({ pressed }) => [styles.stop, pressed && { opacity: 0.8 }]} testID={`stop-${s.place.id}`}>
                        <T variant="subhead" style={styles.time}>{formatJam(s.startMin)}</T>
                        <View style={{ flex: 1 }}>
                          <T variant="subhead">{s.place.nama}</T>
                          <T variant="small" color="ink2">
                            {[kategoriLabel(s.place.kategori), formatDurasi(s.durationMin), formatBiaya(s.place.biaya_min, s.place.biaya_max)].join(' · ')}
                          </T>
                          <T variant="small" color="ink3" style={{ marginTop: 4 }}>{s.reasons.join(' · ')}</T>
                          {ex.spot ? (
                            <T variant="small" style={styles.badge}>Cerita LokaCerita: {ex.spot.name} ({formatJarak(ex.spot.distanceM)})</T>
                          ) : null}
                          {ex.halte ? (
                            <T variant="small" color="ink2" style={{ marginTop: 4 }}>
                              Halte MJT terdekat: {ex.halte.name}{ex.halte.corridor ? ` (${ex.halte.corridor.code})` : ''}
                              {ex.halte.distance_m != null ? `, ${formatJarak(ex.halte.distance_m)}` : ''}
                            </T>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                  {url ? (
                    <Button title="Rute hari ini di Google Maps" icon="navigate-outline" variant="secondary" size="sm"
                      onPress={() => Linking.openURL(url)} style={{ marginTop: 8 }} />
                  ) : null}
                </View>
              );
            })}
            <Button title="Bagikan rencana" icon="share-outline" variant="ghost" onPress={share} style={{ marginTop: 16 }} testID="btn-share" />
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  stop: {
    flexDirection: 'row', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
    borderRadius: radius.md, padding: 14, marginBottom: 8,
  },
  time: { width: 56, fontSize: 15, color: colors.brand },
  badge: {
    marginTop: 6, alignSelf: 'flex-start', backgroundColor: colors.brandSoft, color: colors.brand, fontWeight: '600',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, overflow: 'hidden',
  },
});
