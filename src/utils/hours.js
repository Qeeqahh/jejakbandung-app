// Menafsirkan teks jam buka dari katalog (field jam_buka, teks bebas) menjadi rentang menit dalam sehari.
// Hanya membaca teks yang sudah ada; tidak ada jam yang ditambahkan. Bila teks tidak bisa dibaca,
// hasilnya null dan tempat itu dianggap tanpa batas jam (seperti sebelumnya).
//
// Urutan pembacaan:
//   "24 jam"                         -> 00.00-24.00 (pasti)
//   "08.00-16.00" (rentang pertama)  -> 08.00-16.00 (pasti)
//   "Mulai 11.00 hingga malam"       -> 11.00-21.00 (perkiraan)
//   "Pagi-sore", "Siang-malam", ...  -> rentang kata, lihat tabel di bawah (perkiraan)
//   "Siang hari"                     -> 09.00-17.00 (perkiraan)
//   "Sore (...)"                     -> rentang satu kata (perkiraan)
// Hari tutup (mis. "Senin tutup") tidak dipakai karena rencana belum punya tanggal; teks lengkap
// tetap tampil di halaman Detail.

const H = (h, m = 0) => h * 60 + m;
// Arti kata waktu bila menjadi awal dan akhir rentang.
const WORD_OPEN = { pagi: H(8), siang: H(10), sore: H(15), malam: H(18) };
const WORD_CLOSE = { pagi: H(11), siang: H(15), sore: H(18), malam: H(21) };
const WORDS = 'pagi|siang|sore|malam';
const TIME = '(\\d{1,2})[.:](\\d{2})';

const clampDay = (m) => Math.max(0, Math.min(H(24), m));

function make(open, close, exact) {
  let c = close;
  if (c <= open) c += H(24); // melewati tengah malam
  return { open: clampDay(open), close: Math.min(c, H(24)), exact };
}

/** @returns {{ open: number, close: number, exact: boolean } | null} menit sejak 00.00 */
export function parseJamBuka(text) {
  if (typeof text !== 'string') return null;
  const s = text.toLowerCase().trim();
  if (!s) return null;

  if (/24\s*jam/.test(s)) return make(0, H(24), true);

  const range = s.match(new RegExp(`${TIME}\\s*[-–]\\s*${TIME}`));
  if (range) {
    const [, h1, m1, h2, m2] = range.map(Number);
    return make(H(h1, m1), H(h2, m2), true);
  }

  const mulai = s.match(new RegExp(`mulai\\s+${TIME}`));
  if (mulai) {
    const open = H(Number(mulai[1]), Number(mulai[2]));
    const end = s.match(new RegExp(`(${WORDS})\\b`));
    return make(open, end ? WORD_CLOSE[end[1]] : H(24), false);
  }

  const words = s.match(new RegExp(`^(${WORDS})\\s*[-–]\\s*(${WORDS})\\b`));
  if (words) return make(WORD_OPEN[words[1]], WORD_CLOSE[words[2]], false);

  if (/^siang hari\b/.test(s)) return make(H(9), H(17), false);

  const one = s.match(new RegExp(`^(${WORDS})\\b`));
  if (one) return make(WORD_OPEN[one[1]], WORD_CLOSE[one[1]], false);

  return null;
}

// Jam buka sebuah tempat (null = tidak diketahui atau buka sepanjang hari).
export function openWindow(place) {
  const w = parseJamBuka(place && place.jam_buka);
  if (!w || (w.open === 0 && w.close >= H(24))) return null;
  return w;
}
