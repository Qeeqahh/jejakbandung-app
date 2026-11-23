import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Button from '../components/Button';
import Chip from '../components/Chip';
import Field from '../components/Field';
import RatingStars from '../components/RatingStars';
import T from '../components/T';
import { TopBar } from '../components/Layout';
import { InlineAlert } from '../components/StateViews';
import ApiService from '../services/ApiService';
import { colors, gutter } from '../theme';
import { RATING_WORD } from '../utils/labels';
import { hasErrors, validateReview } from '../utils/validators';

const COCOK = ['Keluarga', 'Pasangan', 'Teman', 'Solo', 'Wisatawan asing'];

export default function WriteReviewScreen({ route, navigation }) {
  const { place } = route.params;
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState({ rating: 0, komentar: '', cocok_untuk: '', biaya: '', tips: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v }));
    // Galat sebuah kolom hilang begitu kolom itu diubah.
    setErrors((e) => {
      if (!e[k]) return e;
      const n = { ...e };
      delete n[k];
      return n;
    });
  };

  const submit = async () => {
    const e = validateReview(form);
    setErrors(e);
    setServerError('');
    if (hasErrors(e)) return;
    setLoading(true);
    try {
      const biaya = String(form.biaya).trim() === '' ? undefined : Number(String(form.biaya).replace(/\./g, ''));
      await ApiService.createReview({
        place: place.id, rating: form.rating, komentar: form.komentar.trim(),
        cocok_untuk: form.cocok_untuk || undefined, biaya, tips: form.tips.trim() || undefined,
      });
      setDone(true);
    } catch (err) {
      const dup = err.code === 'BAD_REQUEST' && (!err.message || /failed to create/i.test(err.message) || err.fieldErrors.user || err.fieldErrors.place);
      setServerError(dup ? 'Kamu sudah pernah menulis ulasan untuk tempat ini.' : err.message);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <View style={[styles.done, { paddingBottom: insets.bottom + 24 }]} testID="review-done">
        <View style={styles.doneIcon}>
          <Ionicons name="checkmark" size={28} color={colors.brand} />
        </View>
        <T variant="title" center>Ulasan terkirim</T>
        <T variant="body" color="ink2" center style={{ marginTop: 8, maxWidth: 300 }}>
          Terima kasih sudah berbagi tentang {place.nama}. Skor tempat sudah diperbarui.
        </T>
        <Button title="Kembali ke tempat" onPress={() => navigation.goBack()} style={{ marginTop: 32, alignSelf: 'stretch' }} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <TopBar onBack={() => navigation.goBack()} icon="close" label="Tutup" />
      <ScrollView contentContainerStyle={[styles.wrap, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <T variant="small" color="ink2">Ulasan untuk</T>
        <T variant="title" accessibilityRole="header" style={{ marginTop: 8 }}>{place.nama}</T>

        <View style={styles.rating}>
          <RatingStars value={form.rating} onChange={set('rating')} size={40} gap={10} />
          <T variant="subhead" style={{ marginTop: 12, color: form.rating ? colors.ink : colors.ink3 }}>
            {form.rating ? RATING_WORD[form.rating] : 'Ketuk bintang untuk menilai'}
          </T>
          {errors.rating ? <T variant="small" style={styles.error}>{errors.rating}</T> : null}
        </View>

        <Field label="Ceritakan pengalamanmu" value={form.komentar} onChangeText={set('komentar')} error={errors.komentar}
          multiline numberOfLines={4} maxLength={1000} placeholder="Apa yang paling berkesan? Apa yang perlu diketahui orang lain?"
          testID="input-komentar" counter={`${form.komentar.length}/1000`} />

        <T variant="small" style={styles.label}>Cocok untuk</T>
        <View style={styles.wrapRow}>
          {COCOK.map((c) => (
            <Chip key={c} label={c} selected={form.cocok_untuk === c} onPress={() => set('cocok_untuk')(form.cocok_untuk === c ? '' : c)} />
          ))}
        </View>

        <Field label="Biaya yang kamu keluarkan" hint="Opsional, per orang" prefix="Rp" value={form.biaya} onChangeText={set('biaya')}
          error={errors.biaya} keyboardType="numeric" placeholder="25.000" testID="input-biaya" style={{ marginTop: 12 }} />
        <Field label="Tips" hint="Opsional" value={form.tips} onChangeText={set('tips')} error={errors.tips} maxLength={500}
          placeholder="Mis. datang pagi sebelum ramai" />

        {serverError ? <InlineAlert testID="server-error" style={{ marginBottom: 16 }}>{serverError}</InlineAlert> : null}
        <Button title="Kirim ulasan" onPress={submit} loading={loading} testID="btn-submit-review" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  wrap: { paddingHorizontal: gutter + 4, paddingTop: 12 },
  rating: {
    alignItems: 'center', paddingVertical: 28, marginTop: 24, marginBottom: 28,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line,
  },
  label: { color: colors.ink, fontWeight: '600', marginBottom: 10 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap' },
  error: { color: colors.danger, marginTop: 8 },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: gutter + 4, backgroundColor: colors.paper },
  doneIcon: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brandSoft,
    alignItems: 'center', justifyContent: 'center', marginBottom: 24,
  },
});
