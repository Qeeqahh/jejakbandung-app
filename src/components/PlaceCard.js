// Tempat dalam daftar. variant "row" (default): thumbnail + teks, mudah dipindai.
// variant "feature": foto besar berjudul serif untuk item teratas Beranda.
import React from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import T from './T';
import { colors, gutter, radius, serif } from '../theme';
import { formatBiaya, formatRating } from '../utils/format';
import { kategoriLabel } from '../utils/labels';

const ICON = {
  alam: 'leaf-outline', sejarah: 'library-outline', kuliner: 'cafe-outline', 'seni-budaya': 'color-palette-outline',
  'kafe-foto': 'cafe-outline', 'workshop-budaya': 'color-palette-outline',
  hiburan: 'happy-outline', makanan: 'restaurant-outline', kerajinan: 'construct-outline', fesyen: 'shirt-outline',
};

export function PlacePhoto({ place, style, iconSize = 24 }) {
  if (place.foto) return <Image source={{ uri: place.foto }} style={[styles.photo, style]} accessibilityIgnoresInvertColors />;
  return (
    <View style={[styles.photo, styles.placeholder, style]}>
      <Ionicons name={ICON[place.kategori] || 'location-outline'} size={iconSize} color={colors.ink3} />
    </View>
  );
}

// Kredit pembuat dan lisensi foto (lisensi CC BY/BY-SA mewajibkannya). Ketuk untuk membuka halaman sumber.
export function PhotoCredit({ place, style }) {
  if (!place.foto || !place.foto_kredit) return null;
  const src = place.foto_sumber;
  return (
    <Pressable onPress={() => src && Linking.openURL(src)} disabled={!src} accessibilityRole={src ? 'link' : 'text'}
      style={style} testID="photo-credit">
      <T variant="small" color="ink3" numberOfLines={2}>Foto: {place.foto_kredit}</T>
    </Pressable>
  );
}

function Meta({ place }) {
  const rated = !!place.jumlah_ulasan;
  return (
    <View style={styles.metaRow}>
      <Ionicons name={rated ? 'star' : 'star-outline'} size={13} color={rated ? colors.star : colors.ink3} style={{ marginRight: 4 }} />
      <T variant="small" style={{ color: rated ? colors.ink : colors.ink3, fontWeight: rated ? '600' : '400' }}>
        {formatRating(place.skor_rating, place.jumlah_ulasan)}
      </T>
      <T variant="small" color="ink3" style={styles.dot}>·</T>
      <T variant="small" color="ink2" numberOfLines={1} style={{ flexShrink: 1 }}>
        {formatBiaya(place.biaya_min, place.biaya_max)}
      </T>
    </View>
  );
}

function Gem() {
  return (
    <View style={styles.gem}>
      <Ionicons name="diamond-outline" size={12} color={colors.brand} style={{ marginRight: 5 }} />
      <T variant="small" style={styles.gemText}>Hidden Gem</T>
    </View>
  );
}

const eyebrowOf = (p) => [kategoriLabel(p.kategori), p.area].filter(Boolean).join(' · ');

export default function PlaceCard({ place, onPress, variant = 'row', last = false, hideGem = false, rank }) {
  const press = () => onPress && onPress(place);
  if (variant === 'feature') {
    return (
      <Pressable
        testID={`place-${place.id}`}
        onPress={press}
        accessibilityRole="button"
        accessibilityLabel={place.nama}
        style={({ pressed }) => [styles.feature, pressed && { opacity: 0.92 }]}
      >
        <PlacePhoto place={place} style={styles.featurePhoto} iconSize={36} />
        <T variant="title" style={{ marginTop: 16, fontSize: 24, lineHeight: 30 }} numberOfLines={2}>{place.nama}</T>
        <T variant="small" color="ink2" style={{ marginTop: 4 }} numberOfLines={1}>
          {rank ? `Nomor ${rank} · ` : ''}{eyebrowOf(place)}
        </T>
        <View style={{ marginTop: 8 }}><Meta place={place} /></View>
        {place.hidden_gem && !hideGem ? <Gem /> : null}
      </Pressable>
    );
  }
  return (
    <Pressable
      testID={`place-${place.id}`}
      onPress={press}
      accessibilityRole="button"
      accessibilityLabel={place.nama}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: 'rgba(27,26,23,0.03)' }]}
    >
      {rank ? (
        <T style={styles.rank} accessibilityLabel={`Peringkat ${rank}`}>{rank}</T>
      ) : null}
      <PlacePhoto place={place} style={styles.thumb} />
      <View style={[styles.body, !last && styles.rule]}>
        <T variant="subhead" numberOfLines={2}>{place.nama}</T>
        <T variant="small" color="ink2" style={{ marginTop: 2 }} numberOfLines={1}>{eyebrowOf(place)}</T>
        <View style={{ marginTop: 8 }}><Meta place={place} /></View>
        {place.hidden_gem && !hideGem ? <Gem /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  photo: { backgroundColor: colors.line },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sunken },
  rank: { fontFamily: serif, fontSize: 20, lineHeight: 24, color: colors.ink3, width: 28, alignSelf: 'center', fontVariant: ['tabular-nums'] },
  feature: { paddingHorizontal: gutter, paddingTop: 20, paddingBottom: 12 },
  featurePhoto: { width: '100%', aspectRatio: 3 / 2, borderRadius: radius.md },
  row: { flexDirection: 'row', paddingLeft: gutter },
  thumb: { width: 76, height: 76, borderRadius: radius.sm, marginVertical: 16 },
  body: { flex: 1, marginLeft: 16, paddingRight: gutter, paddingVertical: 16, justifyContent: 'center' },
  rule: { borderBottomWidth: 1, borderBottomColor: colors.line },
  metaRow: { flexDirection: 'row', alignItems: 'center' },
  dot: { marginHorizontal: 6 },
  gem: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  gemText: { color: colors.brand, fontWeight: '600', fontSize: 12 },
});
