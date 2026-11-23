import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import T from './T';
import { colors, radius } from '../theme';

// variant: primary (aksi utama, hijau), secondary (putih bergaris), ghost (teks saja), danger (teks merah).
export default function Button({
  title, onPress, loading = false, disabled = false, variant = 'primary', icon, size = 'md', style, testID, accessibilityLabel,
}) {
  const off = disabled || loading;
  const v = VARIANTS[variant] || VARIANTS.primary;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ disabled: off, busy: loading }}
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' && styles.sm,
        v.box,
        pressed && !off && v.pressed,
        off && !loading && styles.off,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={v.fg} style={{ marginRight: 8 }} /> : null}
          <T variant="subhead" style={{ color: v.fg, fontSize: size === 'sm' ? 14 : 16 }}>{title}</T>
        </View>
      )}
    </Pressable>
  );
}

const VARIANTS = {
  primary: { box: { backgroundColor: colors.brand }, pressed: { backgroundColor: colors.brandPressed }, fg: '#FFFFFF' },
  secondary: {
    box: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.lineStrong },
    pressed: { backgroundColor: colors.paper },
    fg: colors.ink,
  },
  ghost: { box: { backgroundColor: 'transparent' }, pressed: { backgroundColor: 'rgba(27,26,23,0.05)' }, fg: colors.ink },
  danger: { box: { backgroundColor: 'transparent' }, pressed: { backgroundColor: colors.dangerSoft }, fg: colors.danger },
};

const styles = StyleSheet.create({
  base: { minHeight: 52, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  sm: { minHeight: 40, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center' },
  off: { opacity: 0.4 },
});
