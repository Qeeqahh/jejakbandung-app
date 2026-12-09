// ApiService: satu-satunya pintu ke microservice JejakBandung (dan nanti API kelompok lain).
// Menangani token, timeout, pesan galat yang jelas, dan cache GET sebagai cadangan saat server tak terjangkau.
import { API_URL, REQUEST_TIMEOUT_MS, CACHE_TTL_MS } from '../config';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN', fieldErrors = {} } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

let authToken = null;
let unauthorizedHandler = null;
const cache = new Map();

export function setAuthToken(token) {
  authToken = token || null;
}
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}
export function clearCache() {
  cache.clear();
}

export function buildQuery(params = {}) {
  const parts = [];
  Object.keys(params).forEach((k) => {
    const v = params[k];
    if (v === undefined || v === null || v === '') return;
    parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  });
  return parts.length ? `?${parts.join('&')}` : '';
}

function fieldErrorsOf(data) {
  const out = {};
  const d = data && data.data;
  if (d && typeof d === 'object') {
    Object.keys(d).forEach((k) => {
      if (d[k] && d[k].message) out[k] = d[k].message;
    });
  }
  return out;
}

function toApiError(status, data) {
  if (status === 401) return new ApiError('Sesi berakhir atau kredensial tidak valid. Silakan login lagi.', { status, code: 'UNAUTHORIZED' });
  if (status === 403) return new ApiError('Kamu tidak punya izin untuk tindakan ini.', { status, code: 'FORBIDDEN' });
  if (status === 404) return new ApiError('Data tidak ditemukan.', { status, code: 'NOT_FOUND' });
  if (status === 429) return new ApiError('Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.', { status, code: 'RATE_LIMIT' });
  if (status >= 500) return new ApiError('Layanan sedang bermasalah. Coba lagi nanti.', { status, code: 'SERVER' });
  const fieldErrors = fieldErrorsOf(data);
  const msg = (data && data.message) || 'Data yang dikirim tidak valid.';
  return new ApiError(msg, { status, code: 'BAD_REQUEST', fieldErrors });
}

async function request(method, path, { body, query, auth = true, timeoutMs = REQUEST_TIMEOUT_MS, useCache = false } = {}) {
  const url = `${API_URL}${path}${buildQuery(query)}`;
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && authToken) headers.Authorization = `Bearer ${authToken}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let res;
    try {
      res = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (e) {
      const timedOut = e && e.name === 'AbortError';
      throw new ApiError(
        timedOut ? 'Server terlalu lama merespons. Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internetmu.',
        { code: timedOut ? 'TIMEOUT' : 'NETWORK' }
      );
    }

    let data = null;
    if (res.status !== 204) {
      try {
        data = await res.json();
      } catch (_) {
        data = null;
      }
    }
    if (!res.ok) {
      const err = toApiError(res.status, data);
      if (err.code === 'UNAUTHORIZED' && auth && authToken && unauthorizedHandler) unauthorizedHandler();
      throw err;
    }
    if (useCache) cache.set(url, { data, at: Date.now() });
    return data;
  } catch (err) {
    // Server mati/lambat: pakai data tersimpan bila ada (aplikasi tetap jalan).
    if (useCache && err instanceof ApiError && ['NETWORK', 'TIMEOUT', 'SERVER'].includes(err.code)) {
      const hit = cache.get(url);
      if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { ...hit.data, _cached: true };
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

const q = (s) => String(s).replace(/['"\\]/g, '');

export const ApiService = {
  // --- Akun
  health: () => request('GET', '/health', { auth: false, timeoutMs: 5000 }),
  register: ({ name, email, password }) =>
    request('POST', '/auth/register', { auth: false, body: { name, email, password, passwordConfirm: password } }),
  login: (email, password) => request('POST', '/auth/login', { auth: false, body: { identity: email, password } }),
  refresh: () => request('POST', '/auth/refresh'),
  updateProfile: (userId, data) => request('PATCH', `/users/${userId}`, { body: data }),

  // --- Tempat (Beranda)
  getPlaces: (query) => request('GET', '/places', { query, useCache: true }),
  getPlace: (id) => request('GET', `/places/${id}`, { useCache: true }),
  // Terpopuler = paling banyak diulas; bila jumlahnya sama, skor tertinggi didahulukan.
  getPopular: (perPage = 10) => ApiService.getPlaces({ perPage, sort: '-jumlah_ulasan,-skor_rating' }),
  getHiddenGems: (perPage = 10) =>
    ApiService.getPlaces({ perPage, filter: '(hidden_gem=true)', sort: '-skor_rating' }),
  getForYou: (minat = [], perPage = 10) => {
    const f = minat.map((k) => `kategori='${q(k)}'`).join(' || ');
    return ApiService.getPlaces({ perPage, filter: f ? `(${f})` : undefined, sort: '-skor_rating,-jumlah_ulasan' });
  },

  // --- Ulasan dan check-in
  getReviews: (placeId) =>
    request('GET', '/reviews', { query: { filter: `(place="${q(placeId)}")`, sort: '-created', perPage: 20 }, useCache: true }),
  createReview: (payload) => request('POST', '/reviews', { body: payload }),
  createCheckin: (payload) => request('POST', '/checkins', { body: payload }),
  getCheckins: () => request('GET', '/checkins', { query: { sort: '-created', perPage: 5, expand: 'place' } }),
};

export default ApiService;
