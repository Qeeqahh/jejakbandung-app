import React, { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Button from '../components/Button';
import Chip from '../components/Chip';
import T from '../components/T';
import { SectionTitle } from '../components/Layout';
import { InlineAlert } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import { API_URL } from '../config';
import { colors, gutter } from '../theme';
import { formatTanggal, initials, kategoriLabel } from '../utils/labels';

const MINAT = ['alam', 'sejarah', 'kafe-foto', 'workshop-budaya', 'hiburan', 'makanan', 'kerajinan', 'fesyen'];
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

export default function ProfileScreen() {
  const { user, logout, updateUser } = useAuth();
  const insets = useSafeAreaInsets();
  const saved = (user && user.minat) || [];
  const [minat, setMinat] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ ok: true, text: '' });
  const [checkins, setCheckins] = useState({ status: 'loading', items: [] });

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      ApiService.getCheckins()
        .then((r) => alive && setCheckins({ status: 'ok', items: r.items || [] }))
        .catch(() => alive && setCheckins({ status: 'error', items: [] }));
      return () => {
        alive = false;
      };
    }, [])
  );

  const toggle = (k) => {
    setMsg({ ok: true, text: '' });
    setMinat((m) => (m.includes(k) ? m.filter((x) => x !== k) : [...m, k]));
  };

  const save = async () => {
    setSaving(true);
    setMsg({ ok: true, text: '' });
    try {
      await updateUser({ minat });
      setMsg({ ok: true, text: 'Minat disimpan. Cek tab Cocok Untukmu di Beranda.' });
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setSaving(false);
    }
  };

  const confirmLogout = () => {
    if (Platform.OS === 'web') {
      // Alert dengan beberapa tombol tidak tersedia di web.
      if (typeof window !== 'undefined' && window.confirm('Yakin ingin keluar dari akun ini?')) logout();
      return;
    }
    Alert.alert('Keluar', 'Yakin ingin keluar dari akun ini?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: logout },
    ]);
  };

  const dirty = !sameSet(minat, saved);
  const name = (user && user.name) || 'Pengguna';

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: 32 }}>
      <View style={styles.head}>
        <View style={styles.avatar}>
          <T variant="title" style={{ fontSize: 22, lineHeight: 26, color: colors.ink2 }}>{initials(name)}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T variant="title" numberOfLines={1} accessibilityRole="header">{name}</T>
          {user && user.email ? <T variant="small" color="ink2" style={{ marginTop: 2 }} numberOfLines={1}>{user.email}</T> : null}
        </View>
      </View>

      <View style={styles.section}>
        <SectionTitle
          action={<T variant="small" color="ink3">{minat.length ? `${minat.length} dipilih` : ''}</T>}
          style={{ marginBottom: 4 }}
        >
          Minatmu
        </SectionTitle>
        <T variant="small" color="ink2" style={{ marginBottom: 16 }}>Menentukan isi daftar Cocok Untukmu di Beranda.</T>
        <View style={styles.wrap}>
          {MINAT.map((m) => <Chip key={m} label={kategoriLabel(m)} selected={minat.includes(m)} onPress={() => toggle(m)} testID={`minat-${m}`} />)}
        </View>
        {msg.text ? <InlineAlert tone={msg.ok ? 'success' : 'danger'} style={{ marginTop: 8 }}>{msg.text}</InlineAlert> : null}
        {dirty || saving ? (
          <Button title="Simpan minat" onPress={save} loading={saving} style={{ marginTop: 16 }} testID="btn-save-minat" />
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionTitle>Check-in terakhir</SectionTitle>
        <View style={styles.list}>
          {checkins.status === 'loading' ? <T variant="small" color="ink3" style={styles.listNote}>Memuat...</T> : null}
          {checkins.status === 'error' ? <T variant="small" color="ink3" style={styles.listNote}>Riwayat belum bisa dimuat.</T> : null}
          {checkins.status === 'ok' && !checkins.items.length ? (
            <T variant="small" color="ink3" style={styles.listNote}>Belum ada check-in. Check-in dari halaman tempat saat kamu berada di sana.</T>
          ) : null}
          {checkins.items.map((c) => (
            <View key={c.id} style={styles.item}>
              <Ionicons name="location-outline" size={18} color={colors.ink2} style={{ marginRight: 12 }} />
              <View style={{ flex: 1 }}>
                <T variant="body" numberOfLines={1}>{(c.expand && c.expand.place && c.expand.place.nama) || 'Tempat'}</T>
                <T variant="small" color="ink3" style={{ marginTop: 2 }}>
                  {[`${c.jarak_m} m dari titik`, formatTanggal(c.created)].filter(Boolean).join(' · ')}
                </T>
              </View>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Pressable onPress={confirmLogout} accessibilityRole="button" style={({ pressed }) => [styles.logout, pressed && { opacity: 0.6 }]}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} style={{ marginRight: 12 }} />
          <T variant="body" style={{ color: colors.danger, fontWeight: '500' }}>Keluar</T>
        </Pressable>
        <T variant="small" color="ink3" style={{ marginTop: 24, fontSize: 11 }} selectable>Server · {API_URL}</T>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter },
  avatar: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: colors.sunken,
    alignItems: 'center', justifyContent: 'center', marginRight: 16,
  },
  section: { paddingHorizontal: gutter, marginTop: 40 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  list: { borderTopWidth: 1, borderColor: colors.line },
  listNote: { paddingVertical: 16 },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderColor: colors.line },
  logout: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, alignSelf: 'flex-start' },
});
