export function formatRupiah(n) {
  const v = Math.round(Number(n) || 0);
  return `Rp ${String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function formatBiaya(min, max) {
  const a = Number(min) || 0;
  const b = Number(max) || 0;
  if (a === 0 && b === 0) return 'Gratis';
  if (!b || a === b) return formatRupiah(a || b);
  return `${a === 0 ? 'Gratis' : formatRupiah(a)} - ${formatRupiah(b)}`;
}

export function formatDurasi(minutes) {
  const m = Number(minutes) || 0;
  if (m <= 0) return '-';
  if (m < 60) return `${m} menit`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} jam ${r} menit` : `${h} jam`;
}

export function formatRating(skor, jumlah) {
  if (!jumlah) return 'Belum ada ulasan';
  return `${Number(skor).toFixed(1)} (${jumlah})`;
}

// Dengan nama tempat, Google Maps membuka profil tempat aslinya (rating, foto, jam buka).
// Tanpa nama, jatuh ke titik koordinat saja.
export function mapsUrl(lat, lng, nama, area) {
  const q = nama ? [nama, area, 'Bandung'].filter(Boolean).join(' ') : `${lat},${lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
