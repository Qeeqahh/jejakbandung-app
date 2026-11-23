// Kerangka layar: judul besar dengan inset aman, tombol ikon, judul seksi, dan bottom sheet.
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import T from './T';
import { colors, gutter, radius } from '../theme';

export function ScreenHeader({ eyebrow, title, subtitle, right, style }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 16 }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          {eyebrow ? <T variant="label" style={{ marginBottom: 8 }}>{eyebrow}</T> : null}
          <T variant="title" accessibilityRole="header">{title}</T>
        </View>
        {right}
      </View>
      {subtitle ? <T variant="body" color="ink2" style={{ marginTop: 6 }}>{subtitle}</T> : null}
    </View>
  );
}

// Merek: "Jejak" tegak + "Bandung" miring hijau. Dipakai di Login dan sebagai kop Beranda.
export function Wordmark({ size = 34 }) {
  const line = Math.round(size * 1.18);
  return (
    <T variant="display" accessibilityRole="header" style={{ fontSize: size, lineHeight: line, letterSpacing: size > 24 ? -0.6 : -0.3 }}>
      Jejak<T variant="display" style={{ fontSize: size, lineHeight: line, fontStyle: 'italic', color: colors.brand }}>Bandung</T>
    </T>
  );
}

// Kop seperti terbitan: merek di kiri, keterangan kecil di kanan, satu garis rambut di bawah.
export function Masthead({ right }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.masthead, { paddingTop: insets.top + 14 }]}>
      <Wordmark size={22} />
      {right ? <T variant="small" color="ink3">{right}</T> : null}
    </View>
  );
}

export function IconButton({ icon, onPress, label, tone = 'plain', size = 40, testID }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' },
        tone === 'float' && styles.float,
        tone === 'outline' && styles.outline,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Ionicons name={icon} size={20} color={colors.ink} />
    </Pressable>
  );
}

// Bilah atas sederhana untuk layar dorong (Daftar, Tulis ulasan).
export function TopBar({ onBack, icon = 'arrow-back', label = 'Kembali', title }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.topbar, { paddingTop: insets.top + 4 }]}>
      <IconButton icon={icon} onPress={onBack} label={label} />
      {title ? <T variant="subhead" style={{ marginLeft: 4 }} numberOfLines={1}>{title}</T> : null}
    </View>
  );
}

export function SectionTitle({ children, action, style }) {
  return (
    <View style={[styles.section, style]}>
      <T variant="heading" accessibilityRole="header" style={{ flex: 1 }}>{children}</T>
      {action}
    </View>
  );
}

export function Sheet({ visible, onClose, title, children, footer }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.sheetRoot}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Tutup" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.grabber} />
          <View style={styles.sheetHead}>
            <T variant="heading" style={{ flex: 1 }}>{title}</T>
            <IconButton icon="close" onPress={onClose} label="Tutup" size={36} />
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 8 }}>
            {children}
          </ScrollView>
          {footer ? <View style={styles.sheetFoot}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: gutter, paddingBottom: 16 },
  masthead: {
    flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between',
    paddingHorizontal: gutter, paddingBottom: 4,
  },
  float: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  outline: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  topbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 4, backgroundColor: colors.paper },
  section: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  sheetRoot: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.paper, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '88%',
  },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong, marginTop: 8 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: gutter, paddingRight: 12, paddingTop: 8, paddingBottom: 8 },
  sheetFoot: { flexDirection: 'row', gap: 12, paddingHorizontal: gutter, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
