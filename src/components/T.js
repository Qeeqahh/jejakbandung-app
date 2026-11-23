// Teks bertipe: semua teks aplikasi memakai salah satu varian dari theme.type.
import React from 'react';
import { Text } from 'react-native';
import { colors, type } from '../theme';

export default function T({ variant = 'body', color, center, style, children, ...props }) {
  return (
    <Text
      {...props}
      style={[type[variant], color ? { color: colors[color] || color } : null, center && { textAlign: 'center' }, style]}
    >
      {children}
    </Text>
  );
}
