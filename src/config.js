// URL API sendiri (microservice di STB lewat Cloudflare Tunnel). Release APK wajib https.
// Ganti lewat EXPO_PUBLIC_API_URL (lihat .env.example); untuk uji LAN: http://192.168.1.103:8080/api
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://jejakbandung.stei.site/api').replace(/\/$/, '');
export const REQUEST_TIMEOUT_MS = 10000;
export const CACHE_TTL_MS = 10 * 60 * 1000;
