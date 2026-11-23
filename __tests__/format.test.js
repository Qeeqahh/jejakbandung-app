import { formatBiaya, formatDurasi, formatRating, formatRupiah, mapsUrl } from '../src/utils/format';

test('formatRupiah memakai titik ribuan', () => {
  expect(formatRupiah(25000)).toBe('Rp 25.000');
  expect(formatRupiah(1500000)).toBe('Rp 1.500.000');
});
test('formatBiaya', () => {
  expect(formatBiaya(0, 0)).toBe('Gratis');
  expect(formatBiaya(0, 10000)).toBe('Gratis - Rp 10.000');
  expect(formatBiaya(20000, 20000)).toBe('Rp 20.000');
  expect(formatBiaya(40000, 70000)).toBe('Rp 40.000 - Rp 70.000');
});
test('formatDurasi', () => {
  expect(formatDurasi(45)).toBe('45 menit');
  expect(formatDurasi(90)).toBe('1 jam 30 menit');
  expect(formatDurasi(120)).toBe('2 jam');
  expect(formatDurasi(0)).toBe('-');
});
test('formatRating', () => {
  expect(formatRating(4.456, 10)).toBe('4.5 (10)');
  expect(formatRating(0, 0)).toBe('Belum ada ulasan');
});
test('mapsUrl', () => {
  expect(mapsUrl(-6.9, 107.6)).toBe('https://www.google.com/maps/search/?api=1&query=-6.9%2C107.6');
  expect(mapsUrl(-6.9, 107.6, 'Gedung Sate', 'Citarum')).toBe('https://www.google.com/maps/search/?api=1&query=Gedung%20Sate%20Citarum%20Bandung');
});
