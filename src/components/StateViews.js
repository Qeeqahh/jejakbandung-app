// Tampilan kondisi: memuat, galat (dengan coba lagi), data kosong, dan banner data tersimpan.
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Button from './Button';
import T from './T';
import { colors, gutter } from '../theme';

export function LoadingView({ label = 'Memuat...', compact = false }) {
  return (
    <View style={[styles.center, compact && styles.compact]} testID="loading-view">
      <ActivityIndicator color={colors.ink3} />
      <T variant="small" color="ink3" style={{ marginTop: 12 }}>{label}</T>
    </View>
  );
}

function Message({ icon, title, message, children, testID, compact }) {
  return (
    <View style={[styles.center, compact && styles.compact]} testID={testID}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={28} color={colors.ink3} />
      </View>
      <T variant="heading" center>{title}</T>
      {message ? <T variant="body" color="ink2" center style={styles.msg}>{message}</T> : null}
      {children}
    </View>
  );
}

export function ErrorView({ message, onRetry, compact }) {
  return (
    <Message icon="cloud-offline-outline" title="Belum bisa dimuat" message={message || 'Terjadi kesalahan. Coba lagi.'} testID="error-view" compact={compact}>
      {onRetry ? <Button title="Coba lagi" icon="refresh" variant="secondary" size="sm" onPress={onRetry} style={styles.action} /> : null}
    </Message>
  );
}

export function EmptyView({ title = 'Belum ada data', message, actionLabel, onAction, icon = 'map-outline', compact }) {
  return (
    <Message icon={icon} title={title} message={message} testID="empty-view" compact={compact}>
      {actionLabel ? <Button title={actionLabel} variant="secondary" size="sm" onPress={onAction} style={styles.action} /> : null}
    </Message>
  );
}

export function CachedBanner() {
  return (
    <View style={styles.banner} testID="cached-banner" accessibilityRole="alert">
      <Ionicons name="cloud-offline-outline" size={16} color={colors.warnInk} style={{ marginRight: 8 }} />
      <T variant="small" style={{ color: colors.warnInk, flex: 1 }}>Server tidak terjangkau. Menampilkan data tersimpan.</T>
    </View>
  );
}

// Pesan sebaris di dalam form: galat server atau konfirmasi berhasil.
export function InlineAlert({ tone = 'danger', children, testID, style }) {
  const ok = tone === 'success';
  return (
    <View style={[styles.alert, { backgroundColor: ok ? colors.brandSoft : colors.dangerSoft }, style]} accessibilityRole="alert">
      <Ionicons
        name={ok ? 'checkmark-circle' : 'alert-circle'}
        size={18}
        color={ok ? colors.brand : colors.danger}
        style={{ marginRight: 10, marginTop: 1 }}
      />
      <T variant="small" testID={testID} style={{ flex: 1, color: ok ? colors.brand : colors.danger, fontWeight: '500' }}>
        {children}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  alert: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: 8, paddingVertical: 12, paddingHorizontal: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, paddingVertical: 48 },
  compact: { flex: 0, paddingVertical: 32 },
  icon: { marginBottom: 14 },
  msg: { marginTop: 8, maxWidth: 300 },
  action: { marginTop: 20 },
  banner: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.warnBg,
    paddingVertical: 10, paddingHorizontal: gutter,
  },
});
