// URL API sendiri (microservice di STB lewat Cloudflare Tunnel). Release APK wajib https.
// Ganti lewat EXPO_PUBLIC_API_URL (lihat .env.example); untuk uji LAN: http://192.168.1.103:8080/api
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://jejakbandung.stei.site/api').replace(/\/$/, '');
export const REQUEST_TIMEOUT_MS = 10000;
export const CACHE_TTL_MS = 10 * 60 * 1000;

// --- Layanan mitra (Tugas 3) ---
// LokaCerita (Education): titik belajar sejarah dan budaya di Kota Bandung.
export const LOKACERITA_URL = (process.env.EXPO_PUBLIC_LOKACERITA_URL || 'https://derren.stei.site/api/v1').replace(/\/$/, '');
export const LOKACERITA_KEY = process.env.EXPO_PUBLIC_LOKACERITA_KEY || '';
// TransitKu (Smart City): halte, kedatangan, dan kepadatan bus Metro Jabar Trans.
export const TRANSITKU_URL = (process.env.EXPO_PUBLIC_TRANSITKU_URL || 'https://aglio.stei.site/api/v1').replace(/\/$/, '');
export const TRANSITKU_KEY = process.env.EXPO_PUBLIC_TRANSITKU_KEY || '';
// OSRM (API publik): waktu tempuh antartempat untuk Rencana Perjalanan.
export const OSRM_URL = (process.env.EXPO_PUBLIC_OSRM_URL || 'https://router.project-osrm.org').replace(/\/$/, '');

export const PARTNER_TIMEOUT_MS = 6000;
// Data mitra boleh dipakai ulang lebih lama: katalog titik belajar dan koridor jarang berubah.
export const PARTNER_CACHE_TTL_MS = 30 * 60 * 1000;
// Bila layanan mitra tidak terjangkau dan cache kosong, tampilkan data contoh berlabel jelas.
// Set ke "false" untuk menampilkan pesan galat saja.
export const PARTNER_MOCK_FALLBACK = process.env.EXPO_PUBLIC_PARTNER_MOCK_FALLBACK !== 'false';
