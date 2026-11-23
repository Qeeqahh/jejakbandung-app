// Nama tampilan untuk slug kategori dari API, dan format kecil lain untuk UI.
export const KATEGORI = {
  alam: 'Alam',
  sejarah: 'Sejarah',
  'kafe-foto': 'Kafe & foto',
  'workshop-budaya': 'Workshop budaya',
  hiburan: 'Hiburan',
  makanan: 'Makanan',
  kerajinan: 'Kerajinan',
  fesyen: 'Fesyen',
};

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
