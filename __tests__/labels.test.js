import { KATEGORI_AKTIVITAS, KATEGORI_OLEH, kategoriLabel } from '../src/utils/labels';

describe('kategori', () => {
  test('label kategori baru', () => {
    expect(kategoriLabel('kuliner')).toBe('Kuliner & kafe');
    expect(kategoriLabel('seni-budaya')).toBe('Seni & budaya');
    expect(kategoriLabel('alam')).toBe('Alam & taman kota');
  });

  test('kode lama tetap terbaca selama server belum diperbarui', () => {
    expect(kategoriLabel('kafe-foto')).toBe('Kuliner & kafe');
    expect(kategoriLabel('workshop-budaya')).toBe('Seni & budaya');
  });

  test('pilihan filter tidak memuat kode lama dan tidak tumpang tindih', () => {
    const all = [...KATEGORI_AKTIVITAS, ...KATEGORI_OLEH];
    expect(all).not.toContain('kafe-foto');
    expect(all).not.toContain('workshop-budaya');
    expect(new Set(all).size).toBe(all.length);
  });
});
