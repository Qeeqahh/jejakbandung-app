// Menyusun filter PocketBase dari pilihan pengguna (Cari).
const clean = (s) => String(s).replace(/['"\\]/g, '').trim();

export function buildPlaceFilter(o = {}) {
  const c = [];
  if (o.tipe) c.push(`tipe='${clean(o.tipe)}'`);
  if (o.kategori) c.push(`kategori='${clean(o.kategori)}'`);
  if (typeof o.maxBudget === 'number') c.push(`biaya_min<=${o.maxBudget}`);
  if (typeof o.maxDurasi === 'number') c.push(`durasi_menit<=${o.maxDurasi}`);
  if (o.ramahAnak) c.push('ramah_anak=true');
  if (o.ramahLansia) c.push('ramah_lansia=true');
  if (o.ramahTuris) c.push('ramah_turis=true');
  if (o.transportUmum) c.push('transport_umum=true');
  if (typeof o.minDayaTahan === 'number') c.push(`daya_tahan_hari>=${o.minDayaTahan}`);
  const q = o.q ? clean(o.q) : '';
  if (q) c.push(`(nama~'${q}' || deskripsi~'${q}' || area~'${q}')`);
  return c.length ? `(${c.join(' && ')})` : undefined;
}
