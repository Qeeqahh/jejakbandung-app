// PartnerService: pintu ke layanan kelompok lain (LokaCerita, TransitKu) dan API publik OSRM.
// Bagian dari lapisan ApiService aplikasi; dipisah agar galat mitra tidak bercampur dengan sesi login kita.
//
// Urutan sumber data untuk setiap panggilan:
//   1. live  : respons langsung dari layanan mitra
//   2. cache : respons terakhir yang berhasil (bila mitra mati, lambat, atau 5xx)
//   3. mock  : data contoh sesuai kontrak mitra, berlabel jelas (bila cache juga kosong)
// Dengan begitu aplikasi tidak pernah crash karena layanan kelompok lain sedang mati.
import {
  LOKACERITA_KEY, LOKACERITA_URL, OSRM_URL, PARTNER_CACHE_TTL_MS, PARTNER_MOCK_FALLBACK, PARTNER_TIMEOUT_MS,
  TRANSITKU_KEY, TRANSITKU_URL,
} from '../config';
import { ApiError, buildQuery } from './ApiService';
import { MOCK_CORRIDORS, MOCK_LOKACERITA_LOCATIONS, mockArrivals, mockNearbyStops } from './partnerMocks';
import { estimateTravelMin, haversineM } from '../utils/geo';

export const PROVIDERS = {
  lokacerita: { name: 'LokaCerita', base: () => LOKACERITA_URL, key: () => LOKACERITA_KEY },
  transitku: { name: 'TransitKu', base: () => TRANSITKU_URL, key: () => TRANSITKU_KEY },
};

const cache = new Map();
export function clearPartnerCache() {
  cache.clear();
}

function partnerError(name, status) {
  if (status === 401 || status === 403) {
    return new ApiError(`Akses ke ${name} ditolak. API key kelompok kita perlu diperiksa.`, { status, code: 'UNAUTHORIZED' });
  }
  if (status === 404) return new ApiError(`Data ${name} tidak ditemukan.`, { status, code: 'NOT_FOUND' });
  if (status === 429) return new ApiError(`${name} sedang membatasi permintaan. Coba lagi sebentar.`, { status, code: 'RATE_LIMIT' });
  if (status >= 500) return new ApiError(`Layanan ${name} sedang tidak tersedia.`, { status, code: 'SERVER' });
  return new ApiError(`Permintaan ke ${name} tidak valid.`, { status, code: 'BAD_REQUEST' });
}

// GET ke layanan mitra. Mengembalikan { data, source } dengan source 'live' | 'cache' | 'mock'.
// mockFn dipanggil hanya bila layanan gagal (jaringan, timeout, 5xx, 429) dan cache kosong.
export async function partnerGet(providerId, path, { query, mockFn, timeoutMs = PARTNER_TIMEOUT_MS } = {}) {
  const p = PROVIDERS[providerId];
  const url = `${p.base()}${path}${buildQuery(query)}`;
  const headers = { Accept: 'application/json' };
  if (p.key()) headers['X-API-Key'] = p.key();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let res;
    try {
      res = await fetch(url, { method: 'GET', headers, signal: controller.signal });
    } catch (e) {
      const timedOut = e && e.name === 'AbortError';
      throw new ApiError(
        timedOut ? `${p.name} terlalu lama merespons.` : `Tidak dapat terhubung ke ${p.name}.`,
        { code: timedOut ? 'TIMEOUT' : 'NETWORK' }
      );
    }
    if (!res.ok) throw partnerError(p.name, res.status);
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      throw new ApiError(`Respons ${p.name} tidak bisa dibaca.`, { status: res.status, code: 'SERVER' });
    }
    cache.set(url, { data, at: Date.now() });
    return { data, source: 'live' };
  } catch (err) {
    const recoverable = err instanceof ApiError && ['NETWORK', 'TIMEOUT', 'SERVER', 'RATE_LIMIT'].includes(err.code);
    if (recoverable) {
      const hit = cache.get(url);
      if (hit && Date.now() - hit.at < PARTNER_CACHE_TTL_MS) return { data: hit.data, source: 'cache', error: err };
      if (mockFn && PARTNER_MOCK_FALLBACK) return { data: mockFn(), source: 'mock', error: err };
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------- LokaCerita ----------------
const toSpot = (l) => ({
  id: l.id, name: l.nameId || l.nameEn || l.id, nameEn: l.nameEn, address: l.address, category: l.category,
  lat: Number(l.latitude), lng: Number(l.longitude), radiusM: Number(l.radiusM) || 100,
});

export async function getLearningSpots(city = 'bandung') {
  const r = await partnerGet('lokacerita', '/locations', { query: { city }, mockFn: () => MOCK_LOKACERITA_LOCATIONS });
  const items = ((r.data && r.data.items) || []).map(toSpot).filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
  return { items, source: r.source };
}

// Titik belajar LokaCerita di sekitar sebuah tempat JejakBandung, urut dari yang terdekat.
export async function getNearbyLearningSpots(place, radiusM = 1000) {
  const { items, source } = await getLearningSpots();
  const near = items
    .map((s) => ({ ...s, distanceM: Math.round(haversineM(place.lat, place.lng, s.lat, s.lng)) }))
    .filter((s) => s.distanceM <= radiusM)
    .sort((a, b) => a.distanceM - b.distanceM);
  return { items: near, source };
}

// ---------------- TransitKu ----------------
export async function getNearbyStops(lat, lng, { radius = 800, limit = 3 } = {}) {
  const r = await partnerGet('transitku', '/stops/nearby', { query: { lat, lng, radius, limit }, mockFn: () => mockNearbyStops(lat, lng) });
  return { items: (r.data && r.data.items) || [], source: r.source };
}

export async function getArrivals(stop) {
  const r = await partnerGet('transitku', `/stops/${encodeURIComponent(stop.id)}/arrivals`, { mockFn: () => mockArrivals(stop) });
  return { items: (r.data && r.data.items) || [], source: r.source };
}

export async function getCorridors() {
  const r = await partnerGet('transitku', '/corridors', { query: { perPage: 50 }, mockFn: () => MOCK_CORRIDORS });
  const map = {};
  ((r.data && r.data.items) || []).forEach((c) => {
    map[c.id] = c;
  });
  return { byId: map, source: r.source };
}

const SOURCE_RANK = { live: 0, cache: 1, mock: 2 };
const worst = (...s) => s.filter(Boolean).sort((a, b) => SOURCE_RANK[b] - SOURCE_RANK[a])[0] || 'live';

// Info transportasi untuk satu tempat: halte MJT terdekat, bus berikutnya di halte pertama,
// dan tarif/jam operasi koridornya. Koridor dan kedatangan bersifat pelengkap: bila gagal,
// halte tetap ditampilkan.
export async function getTransitInfo(place) {
  const stops = await getNearbyStops(place.lat, place.lng);
  if (!stops.items.length) return { stops: [], arrivals: [], corridor: null, source: stops.source };
  const first = stops.items[0];
  const [arr, cor] = await Promise.allSettled([getArrivals(first), getCorridors()]);
  const arrivals = arr.status === 'fulfilled' ? arr.value.items : [];
  const corridor = cor.status === 'fulfilled' && first.corridor ? cor.value.byId[first.corridor.id] || null : null;
  const source = worst(stops.source, arr.status === 'fulfilled' ? arr.value.source : null, cor.status === 'fulfilled' ? cor.value.source : null);
  return { stops: stops.items, arrivals, corridor, source };
}

// ---------------- OSRM (API publik) ----------------
// Matriks waktu tempuh (menit) antartitik. Bila OSRM gagal, dipakai perkiraan dari jarak garis lurus.
export async function getTravelMatrix(points, { timeoutMs = 8000 } = {}) {
  const fallback = () => points.map((a) => points.map((b) => (a === b ? 0 : estimateTravelMin(a, b))));
  if (points.length < 2) return { minutes: fallback(), source: 'estimate' };
  const coords = points.map((p) => `${Number(p.lng).toFixed(6)},${Number(p.lat).toFixed(6)}`).join(';');
  const url = `${OSRM_URL}/table/v1/driving/${coords}?annotations=duration`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
    if (!res.ok) throw new Error(`OSRM ${res.status}`);
    const data = await res.json();
    if (data.code !== 'Ok' || !Array.isArray(data.durations)) throw new Error('OSRM tanpa durasi');
    const est = fallback();
    const minutes = data.durations.map((row, i) =>
      row.map((sec, j) => (i === j ? 0 : sec === null || sec === undefined ? est[i][j] : Math.round(sec / 60) + 5))
    );
    return { minutes, source: 'osrm' };
  } catch (_) {
    return { minutes: fallback(), source: 'estimate' };
  } finally {
    clearTimeout(timer);
  }
}

export default {
  getLearningSpots, getNearbyLearningSpots, getNearbyStops, getArrivals, getCorridors, getTransitInfo, getTravelMatrix,
};
