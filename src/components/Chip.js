// Tag pilihan (filter, minat, "cocok untuk"). Tak terpilih = isian tonal tanpa garis; terpilih = tinta.
// Hijau sengaja tidak dipakai: hijau berarti "lakukan", tinta berarti "terpilih".
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import T from './T';
import { colors, radius } from '../theme';

export default function Chip({ label, selected = false, onPress, onRemove, testID, style }) {
  const on = selected || !!onRemove;
  return (
    <Pressable
      testID={testID}
      onPress={onRemove || onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={onRemove ? `Hapus filter ${label}` : label}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [styles.chip, on && styles.on, pressed && (on ? styles.onPressed : styles.pressed), style]}
    >
      <T variant="small" style={[styles.text, on && { color: '#FFFFFF' }]}>{label}</T>
      {onRemove ? <Ionicons name="close" size={14} color="rgba(255,255,255,0.75)" style={{ marginLeft: 6, marginRight: -2 }} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    backgroundColor: colors.sunken,
    marginRight: 8,
    marginBottom: 8,
  },
  pressed: { backgroundColor: colors.line },
  on: { backgroundColor: colors.ink },
  onPressed: { backgroundColor: '#000000' },
  text: { color: colors.ink, fontWeight: '500' },
});
