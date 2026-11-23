// Sistem desain JejakBandung: "buku panduan kota". Lihat DESIGN.md untuk alasan tiap token.
import { Platform } from 'react-native';

export const colors = {
  paper: '#F5F2EC',
  surface: '#FFFFFF',
  sunken: '#EBE6DC', // isian lembut: tag tak terpilih, placeholder foto, avatar
  ink: '#1B1A17',
  ink2: '#57534B',
  ink3: '#8A857B',
  line: '#E3DED4',
  lineStrong: '#CFC8BB',
  brand: '#1F4A38',
  brandPressed: '#173829',
  brandSoft: '#E4ECE6',
  star: '#C98A1B',
  danger: '#B3261E',
  dangerSoft: '#F8E5E3',
  warnBg: '#F7EBD3',
  warnInk: '#6E4A0E',
  scrim: 'rgba(27,26,23,0.45)',
};

export const spacing = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 48 };
export const gutter = 20;
export const radius = { sm: 8, md: 12, lg: 16, full: 999 };

export const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, "Times New Roman", serif' });

// Serif hanya untuk "suara konten": nama tempat, judul layar, merek.
// Semua label antarmuka memakai sans agar nama tempat selalu jadi titik fokus.
export const type = {
  display: { fontFamily: serif, fontSize: 34, lineHeight: 40, letterSpacing: -0.6, color: colors.ink },
  title: { fontFamily: serif, fontSize: 28, lineHeight: 34, letterSpacing: -0.4, color: colors.ink },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.2, color: colors.ink },
  subhead: { fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: -0.1, color: colors.ink },
  body: { fontSize: 15, lineHeight: 22, color: colors.ink },
  small: { fontSize: 13, lineHeight: 18, color: colors.ink2 },
  // Kapital kecil: dipakai hemat, hanya untuk label fakta dan penanda koordinat.
  label: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase', color: colors.ink3 },
};

export const hairline = 1;
