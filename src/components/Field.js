import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import T from './T';
import { colors, radius } from '../theme';

export default function Field({
  label, error, secure = false, hint, counter, labelRight, prefix, icon, style, multiline, onFocus, onBlur, ...props
}) {
  const [hidden, setHidden] = useState(secure);
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.wrap, style]}>
      {label ? (
        <View style={styles.labelRow}>
          <T variant="small" style={styles.label}>{label}</T>
          {counter ? <T variant="small" color="ink3">{counter}</T> : labelRight || null}
        </View>
      ) : null}
      <View style={[styles.box, multiline && styles.boxMulti, focused && styles.focus, error && styles.err]}>
        {icon ? <Ionicons name={icon} size={18} color={colors.ink3} style={{ marginRight: 10 }} /> : null}
        {prefix ? <T variant="body" color="ink3" style={{ marginRight: 6, fontSize: 16 }}>{prefix}</T> : null}
        <TextInput
          style={[styles.input, multiline && styles.inputMulti]}
          placeholderTextColor={colors.ink3}
          selectionColor={colors.brand}
          secureTextEntry={hidden}
          accessibilityLabel={label}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={(e) => { setFocused(true); if (onFocus) onFocus(e); }}
          onBlur={(e) => { setFocused(false); if (onBlur) onBlur(e); }}
          {...props}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Tampilkan password' : 'Sembunyikan password'}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.ink3} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <T variant="small" style={styles.error}>{error}</T>
      ) : hint ? (
        <T variant="small" color="ink3" style={styles.hint}>{hint}</T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 20 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  label: { color: colors.ink, fontWeight: '600' },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
  },
  boxMulti: { alignItems: 'flex-start', paddingVertical: 12 },
  focus: { borderColor: colors.ink },
  err: { borderColor: colors.danger },
  input: {
    flex: 1, minHeight: 50, color: colors.ink, fontSize: 16,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : null),
  },
  inputMulti: { minHeight: 112, paddingTop: 0 },
  error: { color: colors.danger, marginTop: 6 },
  hint: { marginTop: 6 },
});
