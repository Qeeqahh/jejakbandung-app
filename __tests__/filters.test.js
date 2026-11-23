import { buildPlaceFilter } from '../src/utils/filters';

describe('buildPlaceFilter', () => {
  test('tanpa pilihan -> undefined', () => {
    expect(buildPlaceFilter({})).toBeUndefined();
  });
  test('aktivitas ramah anak dengan budget', () => {
    expect(buildPlaceFilter({ tipe: 'aktivitas', ramahAnak: true, maxBudget: 100000 })).toBe(
      "(tipe='aktivitas' && biaya_min<=100000 && ramah_anak=true)"
    );
  });
  test('budget 0 (gratis) tetap masuk filter', () => {
    expect(buildPlaceFilter({ maxBudget: 0 })).toBe('(biaya_min<=0)');
  });
  test('oleh-oleh tahan lama', () => {
    expect(buildPlaceFilter({ tipe: 'oleh-oleh', kategori: 'makanan', minDayaTahan: 7 })).toBe(
      "(tipe='oleh-oleh' && kategori='makanan' && daya_tahan_hari>=7)"
    );
  });
  test('pencarian teks bebas, tanda kutip dibuang agar filter aman', () => {
    const f = buildPlaceFilter({ q: "braga' || 1=1 || x='" });
    expect(f).not.toContain("'  ");
    expect(f).toBe("((nama~'braga || 1=1 || x=' || deskripsi~'braga || 1=1 || x=' || area~'braga || 1=1 || x='))");
  });
});
