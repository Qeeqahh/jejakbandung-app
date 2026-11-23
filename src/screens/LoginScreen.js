import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../components/Button';
import Field from '../components/Field';
import T from '../components/T';
import { InlineAlert } from '../components/StateViews';
import { Wordmark } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { colors, gutter } from '../theme';
import { hasErrors, validateLogin } from '../utils/validators';

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState({ email: '', password: '' });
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
    const e = validateLogin(form);
    setErrors(e);
    setServerError('');
    if (hasErrors(e)) return;
    setLoading(true);
    try {
      await login(form.email, form.password);
    } catch (err) {
      setServerError(err.code === 'BAD_REQUEST' ? 'Email atau password salah.' : err.message);
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 16 }]}
        keyboardShouldPersistTaps="handled"
      >
        <T variant="label" style={{ marginBottom: 14 }}>6.9175° LS · 107.6191° BT</T>
        <Wordmark />
        <T variant="body" color="ink2" style={styles.tag}>
          Tempat seru, oleh-oleh, dan ulasan jujur dari orang yang sudah ke sana.
        </T>

        {/* Form diletakkan di bawah: dekat jempol, dan merek mendapat ruang di atas. */}
        <View style={{ flex: 1, minHeight: 48 }} />
        <View>
          <Field label="Email" value={form.email} onChangeText={set('email')} error={errors.email}
            autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="nama@email.com" testID="input-email" />
          <Field label="Password" value={form.password} onChangeText={set('password')} error={errors.password}
            secure autoComplete="password" placeholder="Password" testID="input-password"
            returnKeyType="go" onSubmitEditing={submit} />

          {serverError ? <InlineAlert testID="server-error" style={{ marginBottom: 16 }}>{serverError}</InlineAlert> : null}
          <Button title="Masuk" onPress={submit} loading={loading} testID="btn-login" />
        </View>

        <Pressable onPress={() => navigation.navigate('Register')} accessibilityRole="link" style={styles.footer} hitSlop={8}>
          <T variant="small" color="ink2">
            Belum punya akun? <T variant="small" style={styles.link}>Daftar</T>
          </T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  wrap: { flexGrow: 1, paddingHorizontal: gutter + 4 },
  tag: { marginTop: 12, maxWidth: 320 },
  footer: { alignItems: 'center', paddingTop: 24, paddingBottom: 4 },
  link: { color: colors.ink, fontWeight: '600', textDecorationLine: 'underline' },
});
