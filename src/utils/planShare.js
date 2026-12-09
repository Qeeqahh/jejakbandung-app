// Simpan dan bagikan Rencana Perjalanan (subdomain supporting "Simpan & Bagikan Rencana").
// Modul ini tidak mengubah algoritma penyusun (utils/itinerary.js); ia hanya mengemas hasilnya:
// - disimpan di HP (SecureStore) agar rencana bisa dibuka lagi tanpa internet,
// - dibagikan sebagai teks + tautan rute Google Maps per hari (https, bisa dibuka siapa pun
//   tanpa memasang aplikasi).
import * as SecureStore from 'expo-secure-store';
import { directionsUrl, formatJam } from './itinerary';
import { formatRupiah } from './format';

export const SAVED_PLAN_KEY = 'jb_saved_plan';
export const ORANG_OPTIONS = [1, 2, 3, 4, 5, 6];
export const MAX_CATATAN = 200;
const FORMAT_VERSION = 1;

export function clampOrang(n) {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return 1;
  return Math.min(ORANG_OPTIONS[ORANG_OPTIONS.length - 1], Math.max(1, v));
}

// Biaya rombongan = biaya per orang × jumlah orang (budget di algoritma tetap per orang).
export function totalForGroup(perOrang, orang) {
  const p = Number(perOrang);
  return (Number.isFinite(p) && p > 0 ? p : 0) * clampOrang(orang);
}

export function cleanCatatan(s) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, MAX_CATATAN);
}

const PLACE_FIELDS = ['id', 'nama', 'tipe', 'kategori', 'area', 'lat', 'lng', 'biaya_min', 'biaya_max'];
function pick(o, keys) {
  const out = {};
  keys.forEach((k) => {
    if (o && o[k] !== undefined && o[k] !== null) out[k] = o[k];
  });
  return out;
}

// Bentuk ringkas untuk disimpan: hanya field yang dipakai layar Rencana.
export function compactPlan({ plan, start, params }, now = new Date()) {
  return {
    v: FORMAT_VERSION,
    savedAt: now.toISOString(),
    params: {
      days: params.days,
      budget: params.budget === undefined ? null : params.budget,
      minat: Array.isArray(params.minat) ? params.minat : [],
      startMode: params.startMode === 'gps' ? 'gps' : 'center',
      orang: clampOrang(params.orang),
      catatan: cleanCatatan(params.catatan),
      excluded: Array.isArray(params.excluded) ? params.excluded : [],
      ramahAnak: !!params.ramahAnak,
      ramahLansia: !!params.ramahLansia,
    },
    start: { id: 'start', lat: Number(start.lat), lng: Number(start.lng), label: start.label },
    plan: {
      totalCost: Number(plan.totalCost) || 0,
      days: plan.days.map((d) => ({
        day: d.day,
        endMin: d.endMin,
        cost: d.cost,
        stops: d.stops.map((s) => ({
          place: pick(s.place, PLACE_FIELDS),
          startMin: s.startMin,
          durationMin: s.durationMin,
          travelMin: s.travelMin,
          waitMin: Number(s.waitMin) || 0,
          reasons: Array.isArray(s.reasons) ? s.reasons : [],
        })),
      })),
    },
  };
}

export function isValidSaved(d) {
  return !!(d && d.v === FORMAT_VERSION && d.plan && Array.isArray(d.plan.days) && d.start && d.params);
}

export async function savePlan(data) {
  await SecureStore.setItemAsync(SAVED_PLAN_KEY, JSON.stringify(data));
}

// Mengembalikan rencana tersimpan, atau null bila tidak ada/rusak (tidak pernah melempar galat).
export async function loadSavedPlan() {
  try {
    const raw = await SecureStore.getItemAsync(SAVED_PLAN_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return isValidSaved(d) ? d : null;
  } catch (_) {
    return null;
  }
}

export async function deleteSavedPlan() {
  try {
    await SecureStore.deleteItemAsync(SAVED_PLAN_KEY);
  } catch (_) {}
}

// Teks untuk dibagikan: jadwal per hari, tautan rute Google Maps per hari, catatan, dan biaya rombongan.
export const COST_NOTE = 'Dihitung dari harga tiket atau belanja terendah; belum termasuk transport, makan, dan parkir.';

// Kebutuhan rombongan yang dipakai menyaring kandidat rencana.
export function ramahLabel({ ramahAnak, ramahLansia } = {}) {
  return [ramahAnak && 'ramah anak', ramahLansia && 'ramah lansia'].filter(Boolean).join(' dan ');
}

export function buildShareText({ plan, start, days, orang = 1, catatan = '', ramahAnak = false, ramahLansia = false }) {
  const n = clampOrang(orang);
  const note = cleanCatatan(catatan);
  const lines = [`Rencana Perjalanan JejakBandung (${days} hari)`, `Titik awal: ${start.label}`];
  if (n > 1) lines.push(`Rombongan: ${n} orang`);
  const ramah = ramahLabel({ ramahAnak, ramahLansia });
  if (ramah) lines.push(`Hanya tempat ${ramah}`);
  if (note) lines.push(`Catatan: ${note}`);
  plan.days.forEach((d) => {
    lines.push('', `Hari ${d.day}`);
    d.stops.forEach((s) => lines.push(`${formatJam(s.startMin)}  ${s.place.nama}`));
    const url = directionsUrl(start, d.stops);
    if (url) lines.push(`Rute Google Maps: ${url}`);
  });
  lines.push('', `Perkiraan biaya minimum: ${formatRupiah(plan.totalCost)} per orang`);
  if (n > 1) lines.push(`Total ${n} orang: ${formatRupiah(totalForGroup(plan.totalCost, n))}`);
  lines.push(COST_NOTE);
  return lines.join('\n');
}
