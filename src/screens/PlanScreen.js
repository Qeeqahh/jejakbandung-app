// Rencana Perjalanan (Tugas 3): layanan terintegrasi yang menggabungkan
// - katalog dan skor ulasan JejakBandung (API sendiri)
// - waktu tempuh antartempat dari OSRM (API publik)
// - titik belajar sejarah dari LokaCerita (kelompok lain)
// - halte Metro Jabar Trans terdekat dari TransitKu (kelompok lain)
// Itinerary disusun algoritma sendiri (utils/itinerary.js) hanya dari kandidat katalog.
// Pengguna dapat menghapus tempat (rencana disusun ulang tanpa tempat itu), mengisi jumlah orang
// dan catatan, menyimpan rencana di HP, dan membagikannya beserta tautan rute Google Maps.
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import Button from '../components/Button';
import Chip from '../components/Chip';
import Field from '../components/Field';
import T from '../components/T';
import { IconButton, ScreenHeader, SectionTitle } from '../components/Layout';
import { CachedBanner, EmptyView, ErrorView, InlineAlert, LoadingView } from '../components/StateViews';
import { SourceNote } from '../components/PartnerSections';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import PartnerService from '../services/PartnerService';
import { colors, gutter, hairline, radius, spacing } from '../theme';
import { formatBiaya, formatDurasi, formatRupiah } from '../utils/format';
import { estimateTravelMin, formatJarak, haversineM, inBandung, PUSAT_KOTA } from '../utils/geo';
import { buildItinerary, directionsUrl, formatJam } from '../utils/itinerary';
import { KATEGORI_AKTIVITAS, kategoriLabel } from '../utils/labels';
import {
  buildShareText, cleanCatatan, compactPlan, COST_NOTE, deleteSavedPlan, loadSavedPlan, MAX_CATATAN, ORANG_OPTIONS,
  ramahLabel, savePlan, totalForGroup,
} from '../utils/planShare';

const DAYS = [1, 2, 3];

// Teks ruas perjalanan di garis jejak. Waktu tempuh dan menunggu buka tampil di sini, jadi
// tidak diulang di daftar alasan tempat.
function legLabel(s, i, start) {
  const from = i === 0 ? `dari ${(start && start.label) || 'titik awal'}` : 'perjalanan';
  const wait = Number(s.waitMin) > 0 ? `, tunggu buka ${s.waitMin} menit` : '';
  return `${s.travelMin} menit ${from}${wait}`;
}
const stopReasons = (s) => (s.reasons || [])
  .filter((r) => !/ menit dari (titik awal|tempat sebelumnya)$/.test(r) && !r.startsWith('Menunggu buka'))
  .join(' · ');
const BUDGETS = [
  { l: '≤ Rp 100 rb', v: 100000 }, { l: '≤ Rp 300 rb', v: 300000 }, { l: '≤ Rp 500 rb', v: 500000 }, { l: 'Tanpa batas', v: null },
];
const MINAT = KATEGORI_AKTIVITAS;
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
  const [orang, setOrang] = useState(1);
  const [catatan, setCatatan] = useState('');
  // Kebutuhan rombongan: bila dipilih, hanya tempat bertanda ramah anak/lansia yang menjadi kandidat.
  const [ramahAnak, setRamahAnak] = useState(false);
  const [ramahLansia, setRamahLansia] = useState(false);
  // Tempat yang dihapus pengguna dari rencana; tidak ikut menjadi kandidat saat disusun ulang.
  const [excluded, setExcluded] = useState([]);
  const [state, setState] = useState({ status: 'idle' });
  const [saved, setSaved] = useState(null); // rencana tersimpan di HP (ringkasan)
  const [saveMsg, setSaveMsg] = useState(null); // { tone, text }

  useEffect(() => {
    let alive = true;
    loadSavedPlan().then((d) => {
      if (alive) setSaved(d);
    });
    return () => {
      alive = false;
    };
  }, []);

  const toggleMinat = (k) => setMinat((m) => (m.includes(k) ? m.filter((x) => x !== k) : [...m, k]));

  // Penyusunan dibagi dua:
  // - susun(): bagian yang butuh jaringan (katalog, titik awal/GPS, matriks OSRM, LokaCerita, halte)
  //   dan disimpan sebagai `base` di state;
  // - planFor()/view(): bagian di HP (algoritma + tampilan) yang dipakai ulang saat tempat dihapus
  //   atau dikembalikan, jadi tidak ada spinner dan tidak ada permintaan ulang ke server.
  const planFor = (base, excl) => buildItinerary(
    base.pool.filter((p) => !excl.includes(p.id)),
    { ...base.opts, start: base.start, travelMin: base.travelMin },
  );

  // Halte MJT per tempat disimpan di halteCache (hasil Promise.allSettled); hanya tempat yang
  // belum pernah ditanyakan yang diminta ke TransitKu.
  const halteFor = async (plan, cache) => {
    const need = plan.days.flatMap((d) => d.stops).filter((s) => !(s.place.id in cache));
    if (!need.length) return cache;
    const res = await Promise.allSettled(need.map((s) => PartnerService.getNearbyStops(
      Number(s.place.lat), Number(s.place.lng), { radius: 800, limit: 1 },
    )));
    const next = { ...cache };
    need.forEach((s, i) => {
      next[s.place.id] = res[i];
    });
    return next;
  };

  const view = (base, plan, halteCache) => {
    const stops = plan.days.flatMap((d) => d.stops);
    const extra = {};
    stops.forEach((s) => {
      const lat = Number(s.place.lat);
      const lng = Number(s.place.lng);
      const spot = base.spots
        .map((sp) => ({ ...sp, distanceM: Math.round(haversineM(lat, lng, sp.lat, sp.lng)) }))
        .filter((sp) => sp.distanceM <= LEARNING_RADIUS_M)
        .sort((a, b) => a.distanceM - b.distanceM)[0];
      const r = halteCache[s.place.id];
      const halte = r && r.status === 'fulfilled' ? r.value.items[0] : null;
      // Tarif koridor dari TransitKu /corridors (sekali naik). Tidak ada bila koridor gagal dimuat.
      const cor = halte && halte.corridor ? base.corridors[halte.corridor.id] : null;
      const fare = cor && Number(cor.fare) > 0 ? Number(cor.fare) : null;
      extra[s.place.id] = { spot: spot || null, halte: halte || null, fare };
    });
    const stopRes = stops.map((s) => halteCache[s.place.id]).filter(Boolean);
    const transitOk = stopRes.filter((r) => r.status === 'fulfilled');
    const transitSource = !stopRes.length ? 'live'
      : transitOk.length < stopRes.length ? 'error'
        : transitOk.some((r) => r.value.source === 'mock') ? 'mock'
          : transitOk.some((r) => r.value.source === 'cache') ? 'cache' : 'live';
    return {
      status: 'ok', plan, start: base.start, note: base.note, extra, cached: base.cached,
      travelSource: base.travelSource, ramah: base.ramah, lokaSource: base.lokaSource, transitSource,
      base, halteCache,
    };
  };

  // excl: daftar id tempat yang dikecualikan (bawaan: pilihan saat ini).
  const susun = async (excl = excluded) => {
    setState({ status: 'loading' });
    setSaveMsg(null);
    let res;
    try {
      res = await ApiService.getPlaces({ perPage: 100, sort: '-skor_rating,-jumlah_ulasan' });
    } catch (e) {
      setState({ status: 'error', message: e.message });
      return;
    }
    // Kandidat disaring kebutuhan rombongan. Tempat yang dihapus pengguna tetap ada di `pool`
    // (dan di matriks OSRM) supaya bisa dikembalikan tanpa memuat ulang; ia dibuang di planFor().
    const pool = (res.items || []).filter((p) => (!ramahAnak || p.ramah_anak === true) && (!ramahLansia || p.ramah_lansia === true));
    const { start, note } = await resolveStart(startMode);

    // Waktu tempuh dari OSRM (satu permintaan matriks untuk titik awal + semua kandidat).
    const points = [start, ...pool.map((p) => ({ id: p.id, lat: Number(p.lat), lng: Number(p.lng) }))];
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

    // Pilihan formulir dibekukan saat disusun, jadi hapus tempat memakai pilihan yang sama dengan rencana yang tampil.
    const base = {
      pool, start, note, travelMin, opts: { days, budget, minat },
      cached: !!res._cached, travelSource: matrix.source,
      ramah: { ramahAnak, ramahLansia }, // pilihan saat rencana ini disusun
    };
    const plan = planFor(base, excl);

    // Data mitra untuk setiap pemberhentian. Bila mitra gagal, rencana tetap tampil.
    const [spotsRes, halteCache, corridors] = await Promise.all([
      PartnerService.getLearningSpots().then((v) => ({ status: 'fulfilled', value: v }), () => ({ status: 'rejected' })),
      halteFor(plan, {}),
      PartnerService.getCorridors().then((c) => c.byId || {}, () => ({})),
    ]);
    base.corridors = corridors;
    base.spots = spotsRes.status === 'fulfilled' ? spotsRes.value.items : [];
    base.lokaSource = spotsRes.status === 'fulfilled' ? spotsRes.value.source : 'error';
    setState(view(base, plan, halteCache));
  };

  // Hapus/kembalikan tempat: susun ulang di HP dari data yang sudah ada. Rencana baru langsung tampil;
  // halte untuk tempat yang baru masuk rencana menyusul di belakang.
  const rebuild = async (next) => {
    setExcluded(next);
    if (state.status !== 'ok' || !state.base) {
      susun(next);
      return;
    }
    const { base, halteCache } = state;
    const plan = planFor(base, next);
    setState(view(base, plan, halteCache));
    const filled = await halteFor(plan, halteCache);
    if (filled !== halteCache) setState((cur) => (cur.plan === plan ? view(base, plan, filled) : cur));
  };

  const removeStop = (id) => rebuild(excluded.includes(id) ? excluded : [...excluded, id]);

  const resetExcluded = () => rebuild([]);

  const share = async () => {
    if (state.status !== 'ok') return;
    const message = buildShareText({
      plan: state.plan, start: state.start, days: state.plan.days.length, orang, catatan, ...state.ramah,
    });
    try {
      await Share.share({ message });
    } catch (_) {}
  };

  const simpan = async () => {
    if (state.status !== 'ok') return;
    const data = compactPlan({
      plan: state.plan, start: state.start,
      params: { ...(state.base ? state.base.opts : { days, budget, minat }), startMode, orang, catatan, excluded, ...state.ramah },
    });
    try {
      await savePlan(data);
      setSaved(data);
      setSaveMsg({ tone: 'success', text: 'Rencana disimpan di HP ini. Bisa dibuka lagi tanpa internet.' });
    } catch (_) {
      setSaveMsg({ tone: 'danger', text: 'Rencana gagal disimpan. Coba lagi.' });
    }
  };

  // Membuka rencana tersimpan apa adanya, dan mengembalikan isian form agar bisa disusun ulang.
  const bukaTersimpan = () => {
    if (!saved) return;
    const p = saved.params;
    setDays(p.days);
    setBudget(p.budget);
    setMinat(p.minat);
    setStartMode(p.startMode);
    setOrang(p.orang);
    setCatatan(p.catatan);
    setExcluded(p.excluded);
    setRamahAnak(!!p.ramahAnak);
    setRamahLansia(!!p.ramahLansia);
    setSaveMsg(null);
    setState({
      status: 'ok', plan: saved.plan, start: saved.start, note: '', extra: {}, savedAt: saved.savedAt,
      ramah: { ramahAnak: !!p.ramahAnak, ramahLansia: !!p.ramahLansia },
    });
  };

  const hapusTersimpan = async () => {
    await deleteSavedPlan();
    setSaved(null);
    setSaveMsg(null);
  };

  const empty = state.status === 'ok' && !state.plan.days.some((d) => d.stops.length);
  const fromSaved = state.status === 'ok' && !!state.savedAt;
  const fmtTanggal = (iso) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  };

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
        <Group title="Kebutuhan rombongan">
          <Chip label="Ramah anak" selected={ramahAnak} onPress={() => setRamahAnak((v) => !v)} testID="plan-ramah-anak" />
          <Chip label="Ramah lansia" selected={ramahLansia} onPress={() => setRamahLansia((v) => !v)} testID="plan-ramah-lansia" />
        </Group>
        <Group title="Jumlah orang">
          {ORANG_OPTIONS.map((n) => (
            <Chip key={n} label={`${n} orang`} selected={orang === n} onPress={() => setOrang(n)} testID={`orang-${n}`} />
          ))}
        </Group>
        <Field label="Catatan (opsional)" value={catatan} onChangeText={(v) => setCatatan(v.slice(0, MAX_CATATAN))}
          placeholder="Mis. bawa anak kecil, pulang sebelum magrib" counter={`${catatan.length}/${MAX_CATATAN}`}
          hint="Disimpan dan ikut dibagikan bersama rencana." style={{ marginTop: 20, marginBottom: 0 }} testID="plan-note" />
        {excluded.length ? (
          <View style={styles.excluded} testID="excluded-info">
            <T variant="small" color="ink2" style={{ flex: 1 }}>{excluded.length} tempat dihapus dari rencana.</T>
            <Button title="Kembalikan semua" variant="ghost" size="sm" onPress={resetExcluded} testID="btn-reset-excluded" />
          </View>
        ) : null}
        <Button title="Susun rencana" icon="sparkles-outline" onPress={() => susun()} loading={state.status === 'loading'}
          style={{ marginTop: 20 }} testID="btn-susun" />
        {saved && !fromSaved ? (
          <View style={styles.savedCard} testID="saved-plan">
            <T variant="subhead">Rencana tersimpan</T>
            <T variant="small" color="ink2" style={{ marginTop: spacing.xxs }}>
              {saved.plan.days.length} hari · {saved.plan.days.reduce((a, d) => a + d.stops.length, 0)} tempat · disimpan {fmtTanggal(saved.savedAt)}
            </T>
            <View style={[styles.wrap, { marginTop: 8 }]}>
              <Button title="Buka" icon="folder-open-outline" variant="secondary" size="sm" onPress={bukaTersimpan} testID="btn-open-saved" />
              <Button title="Hapus" variant="danger" size="sm" onPress={hapusTersimpan} style={{ marginLeft: 8 }} testID="btn-delete-saved" />
            </View>
          </View>
        ) : null}
      </View>

      {state.status === 'loading' ? <LoadingView compact label="Menyusun rencana..." /> : null}
      {state.status === 'error' ? <ErrorView compact message={state.message} onRetry={() => susun()} /> : null}
      {empty ? (
        <EmptyView compact title="Belum ada tempat yang cocok" icon="map-outline"
          message={ramahLabel(state.ramah)
            ? 'Coba naikkan budget, tambah jumlah hari, atau longgarkan pilihan ramah anak/lansia.'
            : 'Coba naikkan budget, kurangi minat, atau tambah jumlah hari.'} />
      ) : null}

      {state.status === 'ok' && !empty ? (
        <View style={{ marginTop: spacing.xxl }} testID="plan-result">
          {state.cached ? <CachedBanner /> : null}
          <View style={{ paddingHorizontal: gutter }}>
            {state.note ? <InlineAlert tone="danger" style={{ marginBottom: 12 }}>{state.note}</InlineAlert> : null}
            <SourceNote source={state.lokaSource} provider="LokaCerita" testID="plan-loka-source" />
            <SourceNote source={state.transitSource} provider="TransitKu" testID="plan-transit-source" />
            {state.transitSource === 'error' ? (
              <T variant="small" color="ink3" style={{ marginBottom: 8 }}>Sebagian info halte TransitKu tidak bisa dimuat.</T>
            ) : null}
            <T variant="small" color="ink3" testID="travel-source">
              {fromSaved
                ? `Rencana tersimpan (${fmtTanggal(state.savedAt)}). Tekan "Susun rencana" untuk menyusun ulang dengan data terbaru.`
                : state.travelSource === 'osrm'
                  ? 'Waktu tempuh dihitung OSRM (rute jalan).'
                  : 'Layanan rute tidak terjangkau, waktu tempuh memakai perkiraan jarak.'}
            </T>
            <T variant="body" style={{ marginTop: 8 }}>
              Perkiraan biaya minimum: <T variant="subhead">{formatRupiah(state.plan.totalCost)}</T> per orang
            </T>
            <T variant="small" color="ink3" testID="plan-cost-note">{COST_NOTE}</T>
            {orang > 1 ? (
              <T variant="body" testID="plan-group-total">
                Total {orang} orang: <T variant="subhead">{formatRupiah(totalForGroup(state.plan.totalCost, orang))}</T>
              </T>
            ) : null}
            {ramahLabel(state.ramah) ? (
              <T variant="small" color="ink2" style={{ marginTop: spacing.xs }} testID="plan-ramah-view">
                Hanya tempat {ramahLabel(state.ramah)}.
              </T>
            ) : null}
            {cleanCatatan(catatan) ? (
              <T variant="small" color="ink2" style={{ marginTop: spacing.xs }} testID="plan-note-view">Catatan: {cleanCatatan(catatan)}</T>
            ) : null}

            {state.plan.days.map((d) => {
              const url = directionsUrl(state.start, d.stops);
              return (
                <View key={d.day} style={{ marginTop: 24 }}>
                  <SectionTitle action={d.stops.length ? <T variant="small" color="ink3" testID={`day-summary-${d.day}`}>{d.stops.length} tempat, selesai {formatJam(d.endMin)}</T> : null}>
                    Hari {d.day}
                  </SectionTitle>
                  {!d.stops.length ? <T variant="body" color="ink2">Tidak ada tempat tersisa yang muat untuk hari ini.</T> : null}
                  {d.stops.map((s, i) => {
                    const ex = state.extra[s.place.id] || {};
                    const last = i === d.stops.length - 1;
                    const reasons = stopReasons(s);
                    return (
                      <React.Fragment key={s.place.id}>
                        {/* Ruas perjalanan menuju tempat ini: garis jejak putus-putus + waktu tempuh. */}
                        <View style={styles.leg} testID={`leg-${s.place.id}`}>
                          <View style={styles.rail}><View style={styles.dash} /></View>
                          <View style={styles.legText}>
                            <Ionicons name="car-outline" size={14} color={colors.ink3} style={{ marginRight: spacing.xs }} />
                            <T variant="small" color="ink3" style={{ flex: 1 }}>{legLabel(s, i, state.start)}</T>
                          </View>
                        </View>
                        <Pressable onPress={() => navigation.navigate('PlaceDetail', { place: s.place })}
                          accessibilityRole="button" style={({ pressed }) => [styles.stop, pressed && { opacity: 0.8 }]} testID={`stop-${s.place.id}`}>
                          <View style={styles.rail}>
                            <T variant="subhead" style={styles.time}>{formatJam(s.startMin)}</T>
                            <View style={styles.dot} />
                            {!last ? <View style={styles.dash} /> : null}
                          </View>
                          <View style={styles.stopBody}>
                            <T variant="subhead">{s.place.nama}</T>
                            <T variant="small" color="ink2">
                              {[kategoriLabel(s.place.kategori), formatDurasi(s.durationMin), formatBiaya(s.place.biaya_min, s.place.biaya_max)].join(' · ')}
                            </T>
                            {reasons ? <T variant="small" color="ink3" style={{ marginTop: spacing.xxs }}>{reasons}</T> : null}
                          {ex.spot ? (
                            <View style={styles.extra}>
                              <Ionicons name="book-outline" size={14} color={colors.ink3} style={styles.extraIcon} />
                              <T variant="small" color="ink2" style={{ flex: 1 }}>Cerita LokaCerita: {ex.spot.name} ({formatJarak(ex.spot.distanceM)})</T>
                            </View>
                          ) : null}
                          {ex.halte ? (
                            <View style={styles.extra}>
                              <Ionicons name="bus-outline" size={14} color={colors.ink3} style={styles.extraIcon} />
                              <T variant="small" color="ink2" style={{ flex: 1 }}>
                                Halte MJT terdekat: {ex.halte.name}{ex.halte.corridor ? ` (${ex.halte.corridor.code})` : ''}
                                {ex.halte.distance_m != null ? `, ${formatJarak(ex.halte.distance_m)}` : ''}
                                {ex.fare ? ` · ${formatRupiah(ex.fare)} sekali naik` : ''}
                              </T>
                            </View>
                          ) : null}
                          </View>
                          {!fromSaved ? (
                            <IconButton icon="close" size={32} label={`Hapus ${s.place.nama} dari rencana`}
                              onPress={() => removeStop(s.place.id)} testID={`remove-${s.place.id}`} />
                          ) : null}
                        </Pressable>
                      </React.Fragment>
                    );
                  })}
                  {url ? (
                    <Button title="Rute hari ini di Google Maps" icon="navigate-outline" variant="secondary" size="sm"
                      onPress={() => Linking.openURL(url)} style={{ marginTop: 8 }} />
                  ) : null}
                </View>
              );
            })}
            {saveMsg ? <InlineAlert tone={saveMsg.tone} style={{ marginTop: 16 }} testID="save-msg">{saveMsg.text}</InlineAlert> : null}
            {!fromSaved ? (
              <Button title="Simpan rencana" icon="bookmark-outline" variant="secondary" onPress={simpan} style={{ marginTop: 16 }} testID="btn-save" />
            ) : null}
            <Button title="Bagikan rencana + rute Google Maps" icon="share-outline" variant="ghost" onPress={share}
              style={{ marginTop: 8 }} testID="btn-share" />
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  // Garis jejak: kolom kiri berisi jam, titik, dan garis putus-putus yang menyambung ke tempat berikutnya.
  // Garis memakai border di keempat sisi (lebar 0) agar putus-putusnya tampil sama di Android dan iOS.
  stop: { flexDirection: 'row' },
  stopBody: { flex: 1, paddingBottom: spacing.md },
  rail: { width: 56, alignItems: 'flex-start' },
  dash: {
    flex: 1, width: 0, marginLeft: 3, minHeight: spacing.xs,
    borderWidth: hairline, borderColor: colors.lineStrong, borderStyle: 'dashed', borderRadius: 1,
  },
  dot: { width: spacing.xs, height: spacing.xs, borderRadius: radius.full, backgroundColor: colors.ink, marginTop: spacing.xxs, marginBottom: spacing.xxs },
  leg: { flexDirection: 'row' },
  legText: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.xs },
  // Jam memakai tinta, bukan hijau: hijau hanya untuk aksi primer, status aktif, dan terverifikasi.
  time: { color: colors.ink, fontVariant: ['tabular-nums'] },
  extra: { flexDirection: 'row', alignItems: 'flex-start', marginTop: spacing.xxs },
  extraIcon: { marginTop: 2, marginRight: spacing.xs }, // marginTop 2: menengahkan ikon 14 px pada baris 18 px
  excluded: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  // Blok tonal tanpa garis, seperti tag tak terpilih.
  savedCard: {
    marginTop: spacing.md, backgroundColor: colors.sunken, borderRadius: radius.sm, padding: spacing.md,
  },
});
