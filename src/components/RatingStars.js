import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

// Mode tampil (value, mendukung setengah bintang) atau input (onChange).
export default function RatingStars({ value = 0, onChange, size = 14, gap = 2 }) {
  const v = Number(value) || 0;
  return (
    <View style={[styles.row, { gap }]} accessibilityLabel={`Rating ${Math.round(v)} dari 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        if (onChange) {
          const on = v >= n;
          return (
            <Pressable
              key={n}
              testID={`star-${n}`}
              onPress={() => onChange(n)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`${n} bintang`}
              accessibilityState={{ selected: on }}
            >
              <Ionicons name={on ? 'star' : 'star-outline'} size={size} color={on ? colors.star : colors.lineStrong} />
            </Pressable>
          );
        }
        const name = v >= n - 0.25 ? 'star' : v >= n - 0.75 ? 'star-half' : 'star-outline';
        return (
          <View key={n}>
            <Ionicons name={name} size={size} color={name === 'star-outline' ? colors.lineStrong : colors.star} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' } });
