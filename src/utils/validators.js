// Validasi form (mengembalikan objek galat per kolom; kosong = valid).
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const hasErrors = (e) => Object.keys(e).length > 0;

export function validateLogin({ email = '', password = '' }) {
  const e = {};
  if (!email.trim()) e.email = 'Email wajib diisi.';
  else if (!EMAIL_RE.test(email.trim())) e.email = 'Format email tidak valid.';
  if (!password) e.password = 'Password wajib diisi.';
  return e;
}

export function validateRegister({ name = '', email = '', password = '', confirm = '' }) {
  const e = {};
  if (name.trim().length < 2) e.name = 'Nama minimal 2 karakter.';
  if (!email.trim()) e.email = 'Email wajib diisi.';
  else if (!EMAIL_RE.test(email.trim())) e.email = 'Format email tidak valid.';
  if (password.length < 8) e.password = 'Password minimal 8 karakter.';
  if (confirm !== password) e.confirm = 'Konfirmasi password tidak sama.';
  return e;
}

export function validateReview({ rating = 0, komentar = '', biaya = '', tips = '' }) {
  const e = {};
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) e.rating = 'Pilih bintang 1 sampai 5.';
  if (komentar.trim().length < 3) e.komentar = 'Komentar minimal 3 karakter.';
  else if (komentar.length > 1000) e.komentar = 'Komentar maksimal 1000 karakter.';
  if (biaya !== '' && biaya !== null) {
    const n = Number(String(biaya).replace(/\./g, ''));
    if (!Number.isFinite(n) || n < 0) e.biaya = 'Biaya harus berupa angka 0 atau lebih.';
  }
  if (tips.length > 500) e.tips = 'Tips maksimal 500 karakter.';
  return e;
}
