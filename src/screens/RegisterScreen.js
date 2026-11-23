import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../components/Button';
import Field from '../components/Field';
import T from '../components/T';
import { TopBar } from '../components/Layout';
import { InlineAlert } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import { colors, gutter } from '../theme';
import { hasErrors, validateRegister } from '../utils/validators';

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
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
    const e = validateRegister(form);
    setErrors(e);
    setServerError('');
    if (hasErrors(e)) return;
    setLoading(true);
    try {
      await register(form);
    } catch (err) {
      setErrors({ ...err.fieldErrors });
      setServerError(Object.keys(err.fieldErrors || {}).length ? 'Periksa kembali isian yang bertanda merah.' : err.message);
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <TopBar onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={[styles.wrap, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <T variant="title" accessibilityRole="header">Buat akun</T>
        <T variant="body" color="ink2" style={{ marginTop: 8, marginBottom: 32 }}>
          Simpan minatmu, check-in di tempat, dan tulis ulasan terverifikasi.
        </T>

        <Field label="Nama" value={form.name} onChangeText={set('name')} error={errors.name}
          autoComplete="name" placeholder="Nama panggilan" testID="input-name" />
        <Field label="Email" value={form.email} onChangeText={set('email')} error={errors.email}
          autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="nama@email.com" testID="input-email" />
        <Field label="Password" value={form.password} onChangeText={set('password')} error={errors.password}
          secure autoComplete="new-password" hint="Minimal 8 karakter" placeholder="Password" testID="input-password" />
        <Field label="Ulangi password" value={form.confirm} onChangeText={set('confirm')} error={errors.confirm}
          secure placeholder="Ulangi password" testID="input-confirm" returnKeyType="go" onSubmitEditing={submit} />

        {serverError ? <InlineAlert testID="server-error" style={{ marginBottom: 16 }}>{serverError}</InlineAlert> : null}
        <Button title="Buat akun" onPress={submit} loading={loading} testID="btn-register" />

        <View style={{ flex: 1 }} />
        <Pressable onPress={() => navigation.goBack()} accessibilityRole="link" style={styles.footer} hitSlop={8}>
          <T variant="small" color="ink2">
            Sudah punya akun? <T variant="small" style={styles.link}>Masuk</T>
          </T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  wrap: { flexGrow: 1, paddingHorizontal: gutter + 4, paddingTop: 16 },
  footer: { alignItems: 'center', paddingTop: 32 },
  link: { color: colors.ink, fontWeight: '600', textDecorationLine: 'underline' },
});
