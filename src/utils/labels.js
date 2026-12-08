// Nama tampilan untuk slug kategori dari API, dan format kecil lain untuk UI.
// Satu tempat punya satu kategori = alasan utama orang datang (aturan lengkap di README).
export const KATEGORI = {
  sejarah: 'Sejarah',
  alam: 'Alam & taman kota',
  'seni-budaya': 'Seni & budaya',
  hiburan: 'Hiburan',
  kuliner: 'Kuliner & kafe',
  // kode lama sebelum migrasi 1796000000, tetap dikenali bila server belum diperbarui
  'kafe-foto': 'Kuliner & kafe',
  'workshop-budaya': 'Seni & budaya',
  makanan: 'Makanan',
  kerajinan: 'Kerajinan',
  fesyen: 'Fesyen',
};

// Urutan pilihan di filter dan minat. Kerajinan disembunyikan sampai ada tempatnya di katalog.
export const KATEGORI_AKTIVITAS = ['sejarah', 'alam', 'seni-budaya', 'hiburan', 'kuliner'];
export const KATEGORI_OLEH = ['makanan', 'fesyen'];

export const kategoriLabel = (k) => KATEGORI[k] || (k ? String(k).replace(/-/g, ' ') : '');

export const RATING_WORD = ['', 'Buruk', 'Kurang', 'Cukup', 'Bagus', 'Luar biasa'];

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatTanggal(iso) {
  if (!iso) return '';
  const d = new Date(String(iso).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}
