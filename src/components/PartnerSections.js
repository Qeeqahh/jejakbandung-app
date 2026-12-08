// Seksi Detail Tempat yang datanya berasal dari kelompok lain (Tugas 3):
// - LearningSpotsSection: titik belajar LokaCerita di sekitar tempat ini
// - TransitSection: halte Metro Jabar Trans terdekat dan bus berikutnya dari TransitKu
// Setiap seksi memuat sendiri dan punya kondisi memuat, galat, kosong, data tersimpan, dan data contoh.
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Button from './Button';
import T from './T';
import { SectionTitle } from './Layout';
import PartnerService from '../services/PartnerService';
import { colors, radius } from '../theme';
import { formatJarak } from '../utils/geo';
import { formatRupiah } from '../utils/format';

const CROWD = {
  GREEN: { label: 'Longgar', color: '#2E7D32' },
  YELLOW: { label: 'Mulai padat', color: '#B7791F' },
  RED: { label: 'Penuh', color: colors.danger },
};

// Catatan asal data: data tersimpan atau data contoh. Data langsung tidak diberi catatan.
export function SourceNote({ source, provider, testID }) {
  if (source !== 'cache' && source !== 'mock') return null;
  const text = source === 'cache'
    ? `${provider} tidak terjangkau. Menampilkan data tersimpan.`
    : `${provider} sedang tidak tersedia. Menampilkan data contoh, bukan data langsung.`;
  return (
    <View style={styles.note} accessibilityRole="alert" testID={testID}>
      <Ionicons name="cloud-offline-outline" size={15} color={colors.warnInk} style={{ marginRight: 8, marginTop: 1 }} />
      <T variant="small" style={{ color: colors.warnInk, flex: 1 }}>{text}</T>
    </View>
  );
}

function PartnerError({ message, onRetry, testID }) {
  return (
    <View style={styles.err} testID={testID}>
      <T variant="small" color="ink2" style={{ flex: 1 }}>{message}</T>
      <Button title="Coba lagi" variant="ghost" size="sm" onPress={onRetry} />
    </View>
  );
}

function usePartner(loader, deps) {
  const [state, setState] = useState({ status: 'loading', data: null, source: 'live', message: '' });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading', message: '' }));
    try {
      const r = await loader();
      setState({ status: 'ok', data: r, source: r.source, message: '' });
    } catch (e) {
      setState({ status: 'error', data: null, source: 'live', message: e.message || 'Layanan mitra tidak tersedia.' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    load();
  }, [load]);
  return [state, load];
}

export function LearningSpotsSection({ place }) {
  const [s, reload] = usePartner(() => PartnerService.getNearbyLearningSpots(place, 1000), [place.id]);
  const items = (s.data && s.data.items) || [];
  return (
    <View testID="section-lokacerita">
      <SectionTitle style={{ marginTop: 32 }} action={<T variant="small" color="ink3">dari LokaCerita</T>}>
        Cerita sejarah di sekitar
      </SectionTitle>
      {s.status === 'loading' ? <T variant="small" color="ink3">Memuat titik belajar...</T> : null}
      {s.status === 'error' ? <PartnerError message={s.message} onRetry={reload} testID="lokacerita-error" /> : null}
      {s.status === 'ok' ? (
        <>
          <SourceNote source={s.source} provider="LokaCerita" testID="lokacerita-source" />
          {items.length ? (
            items.map((it) => (
              <View key={it.id} style={styles.card}>
                <Ionicons name="book-outline" size={18} color={colors.brand} style={{ marginRight: 12, marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <T variant="subhead" style={{ fontSize: 15 }}>{it.name}</T>
                  <T variant="small" color="ink2">{[it.address, formatJarak(it.distanceM)].filter(Boolean).join(' · ')}</T>
                  <T variant="small" color="ink3" style={{ marginTop: 4 }}>Buka aplikasi LokaCerita di lokasi untuk membaca kisah dan mengerjakan kuisnya.</T>
                </View>
              </View>
            ))
          ) : (
            <T variant="body" color="ink2" testID="lokacerita-empty">Belum ada titik belajar LokaCerita dalam 1 km dari tempat ini.</T>
          )}
        </>
      ) : null}
    </View>
  );
}

export function TransitSection({ place }) {
  const [s, reload] = usePartner(() => PartnerService.getTransitInfo(place), [place.id]);
  const d = s.data || {};
  const stop = (d.stops || [])[0];
  const arrivals = (d.arrivals || []).slice(0, 2);
  return (
    <View testID="section-transitku">
      <SectionTitle style={{ marginTop: 24 }} action={<T variant="small" color="ink3">dari TransitKu</T>}>
        Naik bus Metro Jabar Trans
      </SectionTitle>
      {s.status === 'loading' ? <T variant="small" color="ink3">Mencari halte terdekat...</T> : null}
      {s.status === 'error' ? <PartnerError message={s.message} onRetry={reload} testID="transitku-error" /> : null}
      {s.status === 'ok' ? (
        <>
          <SourceNote source={s.source} provider="TransitKu" testID="transitku-source" />
          {stop ? (
            <View style={styles.card}>
              <Ionicons name="bus-outline" size={18} color={colors.brand} style={{ marginRight: 12, marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <T variant="subhead" style={{ fontSize: 15 }}>{stop.name}</T>
                <T variant="small" color="ink2">
                  {[stop.corridor && stop.corridor.code, stop.toward ? `arah ${stop.toward}` : null, stop.distance_m != null ? `${formatJarak(stop.distance_m)} dari sini` : null]
                    .filter(Boolean).join(' · ')}
                </T>
                {d.corridor ? (
                  <T variant="small" color="ink2">
                    {[d.corridor.fare ? `Tarif ${formatRupiah(d.corridor.fare)}` : null, d.corridor.operating_hours].filter(Boolean).join(' · ')}
                  </T>
                ) : null}
                {arrivals.length ? (
                  <View style={{ marginTop: 8 }}>
                    {arrivals.map((a) => {
                      const c = CROWD[a.crowd_status] || { label: 'Kepadatan tidak diketahui', color: colors.ink3 };
                      return (
                        <View key={a.vehicle_id} style={styles.arrival}>
                          <T variant="small" style={{ fontWeight: '600', color: colors.ink, width: 72 }}>± {a.eta_min} menit</T>
                          <View style={[styles.dot, { backgroundColor: c.color }]} />
                          <T variant="small" color="ink2" style={{ flex: 1 }}>
                            {c.label}{a.load_factor != null ? ` (${Math.round(a.load_factor)}%)` : ''} · {a.plate_number}
                          </T>
                        </View>
                      );
                    })}
                    <T variant="small" color="ink3" style={{ marginTop: 4 }}>Waktu tiba dan kepadatan adalah perkiraan TransitKu.</T>
                  </View>
                ) : (
                  <T variant="small" color="ink3" style={{ marginTop: 6 }}>Belum ada bus tersinkron yang menuju halte ini.</T>
                )}
              </View>
            </View>
          ) : (
            <T variant="body" color="ink2" testID="transitku-empty">Tidak ada halte Metro Jabar Trans dalam 800 m dari tempat ini.</T>
          )}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'flex-start', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line,
    borderRadius: radius.md, padding: 14, marginBottom: 8,
  },
  note: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: colors.warnBg, borderRadius: radius.sm, padding: 10, marginBottom: 8 },
  err: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.sunken, borderRadius: radius.sm, paddingLeft: 12, paddingVertical: 4 },
  arrival: { flexDirection: 'row', alignItems: 'center', paddingVertical: 3 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
});
