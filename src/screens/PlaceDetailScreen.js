import React, { useCallback, useRef, useState } from 'react';
import { Animated, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import Button from '../components/Button';
import RatingStars from '../components/RatingStars';
import T from '../components/T';
import { PhotoCredit, PlacePhoto } from '../components/PlaceCard';
import { IconButton, SectionTitle } from '../components/Layout';
import { CachedBanner, ErrorView, InlineAlert, LoadingView } from '../components/StateViews';
import { LearningSpotsSection, TransitSection } from '../components/PartnerSections';
import ApiService from '../services/ApiService';
import { colors, gutter } from '../theme';
import { formatBiaya, formatDurasi, mapsUrl } from '../utils/format';
import { formatTanggal, initials, kategoriLabel } from '../utils/labels';

function Fact({ label, value, wide }) {
  return (
    <View style={[styles.fact, wide && { width: '100%' }]}>
      <T variant="label">{label}</T>
      <T variant="subhead" style={{ marginTop: 6 }}>{value}</T>
    </View>
  );
}

function Check({ label, value }) {
  return (
    <View style={styles.check} accessible accessibilityLabel={`${label}: ${value ? 'ya' : 'tidak'}`}>
      <Ionicons name={value ? 'checkmark' : 'close'} size={18} color={value ? colors.brand : colors.ink3} style={{ marginRight: 12 }} />
      <T variant="body" style={{ color: value ? colors.ink : colors.ink3 }}>{label}</T>
    </View>
  );
}

function Review({ r, last }) {
  const meta = [r.cocok_untuk ? `Cocok untuk ${r.cocok_untuk.toLowerCase()}` : null, r.biaya ? `Habis ${formatBiaya(r.biaya, r.biaya)}` : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <View style={[styles.review, !last && styles.rule]}>
      <View style={styles.revHead}>
        <View style={styles.avatar}><T variant="small" style={{ fontWeight: '600', color: colors.ink2 }}>{initials(r.nama_pengulas || 'Pengguna')}</T></View>
        <View style={{ flex: 1 }}>
          <T variant="subhead" style={{ fontSize: 15 }} numberOfLines={1}>{r.nama_pengulas || 'Pengguna'}</T>
          <View style={styles.revSub}>
            <RatingStars value={r.rating} size={12} />
            {r.created ? <T variant="small" color="ink3" style={{ marginLeft: 8 }}>{formatTanggal(r.created)}</T> : null}
          </View>
        </View>
        {r.terverifikasi ? (
          <View style={styles.verified} accessibilityLabel="Ulasan terverifikasi">
            <Ionicons name="checkmark-circle" size={14} color={colors.brand} style={{ marginRight: 4 }} />
            <T variant="small" style={{ color: colors.brand, fontWeight: '600', fontSize: 12 }}>Terverifikasi</T>
          </View>
        ) : null}
      </View>
      {r.komentar ? <T variant="body" style={{ marginTop: 12 }}>{r.komentar}</T> : null}
      {meta ? <T variant="small" color="ink2" style={{ marginTop: 8 }}>{meta}</T> : null}
      {r.tips ? (
        <View style={styles.tips}>
          <T variant="label" style={{ color: colors.ink2, marginBottom: 4 }}>Tips</T>
          <T variant="small" color="ink">{r.tips}</T>
        </View>
      ) : null}
    </View>
  );
}

export default function PlaceDetailScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState(route.params.place);
  const [reviews, setReviews] = useState({ status: 'loading', items: [], cached: false, message: '' });
  const [checkin, setCheckin] = useState({ loading: false, ok: false, msg: '' });
  const scrollY = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        try {
          const fresh = await ApiService.getPlace(route.params.place.id);
          if (alive) setPlace(fresh);
        } catch (_) {}
        try {
          const res = await ApiService.getReviews(route.params.place.id);
          if (alive) setReviews({ status: 'ok', items: res.items || [], cached: !!res._cached, message: '' });
        } catch (e) {
          if (alive) setReviews({ status: 'error', items: [], cached: false, message: e.message });
        }
      })();
      return () => {
        alive = false;
      };
    }, [route.params.place.id])
  );

  const doCheckin = async () => {
    setCheckin({ loading: true, ok: false, msg: '' });
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setCheckin({ loading: false, ok: false, msg: 'Izin lokasi ditolak. Aktifkan izin lokasi untuk check-in.' });
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const r = await ApiService.createCheckin({ place: place.id, lat: pos.coords.latitude, lng: pos.coords.longitude });
      setCheckin({ loading: false, ok: true, msg: `Check-in berhasil (${r.jarak_m} m dari lokasi). Ulasanmu dalam 7 hari akan berstatus Terverifikasi.` });
    } catch (e) {
      setCheckin({ loading: false, ok: false, msg: e.message || 'Check-in gagal.' });
    }
  };

  const isAkt = place.tipe === 'aktivitas';
  const heroH = place.foto ? 320 : 168;
  const barOpacity = scrollY.interpolate({ inputRange: [heroH - insets.top - 96, heroH - insets.top - 56], outputRange: [0, 1], extrapolate: 'clamp' });
  const facts = [
    { label: 'Biaya', value: formatBiaya(place.biaya_min, place.biaya_max) },
    Number(place.durasi_menit) > 0 ? { label: 'Durasi', value: formatDurasi(place.durasi_menit) } : null,
    place.jam_buka ? { label: 'Jam buka', value: place.jam_buka } : null,
    !isAkt && place.daya_tahan_hari ? { label: 'Daya tahan', value: `${place.daya_tahan_hari} hari` } : null,
  ].filter(Boolean);
  const rated = !!place.jumlah_ulasan;

  return (
    <View style={styles.root}>
      <Animated.ScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
      >
        <PlacePhoto place={place} style={[styles.hero, { height: heroH }]} iconSize={32} />
        <PhotoCredit place={place} style={styles.credit} />

        <View style={styles.pad}>
          <T variant="label">{[kategoriLabel(place.kategori), place.area].filter(Boolean).join(' · ')}</T>
          <T variant="title" accessibilityRole="header" style={{ marginTop: 8 }}>{place.nama}</T>

          <View style={styles.scoreRow}>
            {rated ? (
              <>
                <T variant="subhead">{Number(place.skor_rating).toFixed(1)}</T>
                <View style={{ marginHorizontal: 8 }}><RatingStars value={place.skor_rating} size={14} /></View>
                <T variant="small" color="ink2">{place.jumlah_ulasan} ulasan</T>
              </>
            ) : (
              <T variant="small" color="ink3">Belum ada ulasan</T>
            )}
          </View>
          {place.hidden_gem ? (
            <View style={styles.gem}>
              <Ionicons name="diamond-outline" size={14} color={colors.brand} style={{ marginRight: 6 }} />
              <T variant="small" style={{ color: colors.brand, fontWeight: '600' }}>Hidden Gem</T>
              <T variant="small" color="ink2"> · dinilai tinggi, jarang diulas</T>
            </View>
          ) : null}

          {place.deskripsi ? <T variant="body" color="ink2" style={{ marginTop: 16 }}>{place.deskripsi}</T> : null}

          <View style={styles.facts}>
            {facts.map((f) => <Fact key={f.label} {...f} wide={String(f.value).length > 16} />)}
          </View>

          <SectionTitle style={{ marginTop: 32 }}>Cara ke sana</SectionTitle>
          {place.akses_transport ? <T variant="body" color="ink2">{place.akses_transport}</T> : null}
          <Pressable
            onPress={() => Linking.openURL(mapsUrl(place.lat, place.lng, place.nama, place.area))}
            accessibilityRole="link"
            style={({ pressed }) => [styles.mapRow, pressed && { opacity: 0.7 }]}
          >
            <T variant="subhead" style={{ fontSize: 15, color: colors.brand }}>Buka di Google Maps</T>
            <Ionicons name="open-outline" size={15} color={colors.brand} style={{ marginLeft: 6 }} />
          </Pressable>
          <TransitSection place={place} />

          <SectionTitle style={{ marginTop: 32 }}>Ramah untuk</SectionTitle>
          <View style={styles.checks}>
            {isAkt ? (
              <>
                <Check label="Anak-anak" value={place.ramah_anak} />
                <Check label="Lansia" value={place.ramah_lansia} />
              </>
            ) : null}
            <Check label="Turis asing" value={place.ramah_turis} />
          </View>

          <LearningSpotsSection place={place} />

          <SectionTitle
            style={{ marginTop: 32, marginBottom: 0 }}
            action={reviews.items.length ? <T variant="small" color="ink3">{reviews.items.length} terbaru</T> : null}
          >
            Ulasan
          </SectionTitle>
        </View>

        {reviews.cached ? <CachedBanner /> : null}
        {reviews.status === 'loading' ? <LoadingView compact label="Memuat ulasan..." /> : null}
        {reviews.status === 'error' ? <ErrorView compact message={reviews.message} /> : null}
        {reviews.status === 'ok' && !reviews.items.length ? (
          <View style={[styles.pad, { paddingTop: 12 }]}>
            <T variant="body" color="ink2">Belum ada ulasan. Check-in dulu, lalu jadilah yang pertama menulis ulasan terverifikasi.</T>
          </View>
        ) : null}
        <View style={{ paddingHorizontal: gutter }}>
          {reviews.items.map((r, i) => <Review key={r.id} r={r} last={i === reviews.items.length - 1} />)}
        </View>
      </Animated.ScrollView>

      {/* Bilah atas muncul setelah foto lewat, agar tombol kembali tidak menimpa teks. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.topbar, { height: insets.top + 56, opacity: barOpacity }]}
      >
        <T variant="subhead" numberOfLines={1} style={styles.topTitle}>{place.nama}</T>
      </Animated.View>
      <View style={[styles.back, { top: insets.top + 8 }]}>
        <IconButton icon="arrow-back" tone="float" label="Kembali" onPress={() => navigation.goBack()} />
      </View>

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {checkin.msg ? (
          <InlineAlert tone={checkin.ok ? 'success' : 'danger'} style={{ marginBottom: 12 }} testID="checkin-msg">{checkin.msg}</InlineAlert>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button title="Tulis ulasan" variant="secondary" style={{ flex: 1 }}
            onPress={() => navigation.navigate('WriteReview', { place })} testID="btn-review" />
          <Button title="Check-in" icon="location-outline" style={{ flex: 1 }}
            onPress={doCheckin} loading={checkin.loading} testID="btn-checkin" />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  credit: { paddingHorizontal: gutter, paddingTop: 6 },
  root: { flex: 1, backgroundColor: colors.paper },
  hero: { width: '100%', height: 320 },
  back: { position: 'absolute', left: 12 },
  topbar: {
    position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.paper,
    borderBottomWidth: 1, borderBottomColor: colors.line, justifyContent: 'flex-end',
  },
  topTitle: { marginLeft: 64, marginRight: gutter, marginBottom: 17 },
  pad: { paddingHorizontal: gutter, paddingTop: 24 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  gem: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 10 },
  facts: {
    flexDirection: 'row', flexWrap: 'wrap', marginTop: 24,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, paddingTop: 4, paddingBottom: 4,
  },
  fact: { width: '50%', paddingVertical: 14, paddingRight: 12 },
  mapRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingVertical: 10, marginTop: 4 },
  checks: {},
  check: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  review: { paddingVertical: 20 },
  rule: { borderBottomWidth: 1, borderBottomColor: colors.line },
  revHead: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.sunken,
    alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  revSub: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  verified: { flexDirection: 'row', alignItems: 'center', marginLeft: 8 },
  tips: { marginTop: 12, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: colors.lineStrong },
  bar: {
    paddingHorizontal: gutter, paddingTop: 12, backgroundColor: colors.paper,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
});
