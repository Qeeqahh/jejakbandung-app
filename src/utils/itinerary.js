// Itinerary Otomatis (subdomain core): menyusun rencana per hari HANYA dari kandidat katalog JejakBandung.
// Algoritma serakah (greedy) yang bisa diuji: di setiap langkah dipilih tempat dengan nilai terbaik
// (skor ulasan, kecocokan minat, Hidden Gem) dikurangi penalti waktu tempuh, selama masih muat
// dalam jam jalan-jalan hari itu, jam buka tempat, dan sisa budget. Tidak ada tempat yang dikarang.
// Jam buka dibaca dari teks jam_buka (utils/hours.js): kunjungan harus selesai sebelum tutup, dan bila
// tiba sebelum buka, waktu menunggu dihitung seperti waktu tempuh (ikut mengurangi nilai).
import { estimateTravelMin } from './geo';
import { openWindow } from './hours';
import { kategoriLabel } from './labels';

export const DAY_START_MIN = 9 * 60; // mulai 09.00
export const DAY_MINUTES = 8 * 60; // 8 jam jalan-jalan per hari
const DEFAULT_DURATION = 90;
const PRIOR = 3.5; // skor tempat tanpa ulasan, sama dengan rata-rata awal di microservice

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
export const placeScore = (p) => (num(p.jumlah_ulasan) > 0 ? num(p.skor_rating, PRIOR) : PRIOR);

function value(p, minat, travelMin) {
  let v = placeScore(p);
  if (minat.length && minat.includes(p.kategori)) v += 1;
  if (p.hidden_gem) v += 0.3;
  return v - travelMin * 0.03; // 30 menit perjalanan = -0,9 poin
}

function reasonsFor(p, minat, travelMin, fromStart, waitMin = 0) {
  const r = [];
  if (num(p.jumlah_ulasan) > 0) r.push(`Skor ${placeScore(p).toFixed(1)} dari ${p.jumlah_ulasan} ulasan`);
  if (minat.includes(p.kategori)) r.push(`Sesuai minat ${kategoriLabel(p.kategori).toLowerCase()}`);
  if (p.hidden_gem) r.push('Hidden Gem');
  if (num(p.biaya_min) === 0) r.push('Gratis');
  r.push(`${travelMin} menit dari ${fromStart ? 'titik awal' : 'tempat sebelumnya'}`);
  const w = openWindow(p);
  if (w) r.push(`Buka ${w.exact ? '' : 'sekitar '}${formatJam(w.open)}-${formatJam(w.close)}`);
  if (waitMin > 0) r.push(`Menunggu buka ${waitMin} menit`);
  return r;
}

const olehValue = (c) => placeScore(c.p) - (c.t + c.wait) * 0.03;

// Jadwal kunjungan bila berangkat pada menit ke-`clock` (sejak DAY_START_MIN) dengan waktu tempuh t.
// null bila tempat sudah tutup sebelum kunjungan selesai.
function slot(p, clock, t, dur) {
  const arrive = DAY_START_MIN + clock + t;
  const w = openWindow(p);
  const begin = w ? Math.max(arrive, w.open) : arrive;
  if (w && begin + dur > w.close) return null;
  return { begin, wait: begin - arrive };
}

export function formatJam(minutesOfDay) {
  const m = Math.round(minutesOfDay);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
}

/**
 * @param {Array} places kandidat dari GET /places (tipe aktivitas dan oleh-oleh)
 * @param {Object} o
 *   days: jumlah hari (1-3), budget: batas biaya per orang (null = tanpa batas), minat: slug kategori,
 *   start: { id, lat, lng }, travelMin(a, b): menit tempuh antar titik { id, lat, lng } (default perkiraan jarak),
 *   dayMinutes: menit jalan-jalan per hari
 * @returns {{ days: Array, totalCost: number, leftover: number }}
 */
export function buildItinerary(places, o = {}) {
  const days = Math.max(1, Math.min(7, Math.round(num(o.days, 1))));
  const minat = Array.isArray(o.minat) ? o.minat : [];
  const start = o.start;
  const travel = o.travelMin || estimateTravelMin;
  const dayMinutes = num(o.dayMinutes, DAY_MINUTES);
  let budgetLeft = o.budget === null || o.budget === undefined ? Infinity : num(o.budget);

  const valid = (places || []).filter((p) => p && p.id && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)));
  const pool = valid.filter((p) => p.tipe !== 'oleh-oleh');
  const oleh = valid.filter((p) => p.tipe === 'oleh-oleh');
  const used = new Set();
  const plan = [];
  let totalCost = 0;

  for (let d = 0; d < days; d += 1) {
    const stops = [];
    let here = start;
    let fromStart = true;
    let clock = 0;
    let dayCost = 0;
    const lastDay = d === days - 1;
    // Toko oleh-oleh terbaik yang masih terjangkau bila berangkat dari `from` pada menit `at`.
    const olehFrom = (from, at, budget) => oleh
      .filter((p) => !used.has(p.id) && num(p.biaya_min) <= budget)
      .map((p) => {
        const t = travel(from, { id: p.id, lat: num(p.lat), lng: num(p.lng) });
        const dur = num(p.durasi_menit, 30) || 30;
        const sl = slot(p, at, t, dur);
        return sl && at + t + sl.wait + dur <= dayMinutes ? { p, t, dur, ...sl } : null;
      })
      .filter(Boolean)
      .sort((a, b) => olehValue(b) - olehValue(a) || (a.p.id < b.p.id ? -1 : 1))[0];

    for (;;) {
      let best = null;
      // Hari terakhir: tempat berikutnya hanya dipilih bila setelahnya masih ada toko oleh-oleh yang
      // terjangkau dan buka. Bila sejak awal tidak ada yang terjangkau, syarat ini tidak berlaku.
      const keepOleh = lastDay && !!olehFrom(here, clock, budgetLeft);
      pool.forEach((p) => {
        if (used.has(p.id)) return;
        const cost = num(p.biaya_min);
        if (cost > budgetLeft) return;
        const t = travel(here, { id: p.id, lat: num(p.lat), lng: num(p.lng) });
        const dur = num(p.durasi_menit, DEFAULT_DURATION) || DEFAULT_DURATION;
        const sl = slot(p, clock, t, dur);
        if (!sl || clock + t + sl.wait + dur > dayMinutes) return;
        const here2 = { id: p.id, lat: num(p.lat), lng: num(p.lng) };
        if (keepOleh && !olehFrom(here2, clock + t + sl.wait + dur, budgetLeft - cost)) return;
        const v = value(p, minat, t + sl.wait);
        if (!best || v > best.v || (v === best.v && p.id < best.p.id)) best = { p, t, dur, cost, v, ...sl };
      });
      if (!best) break;
      used.add(best.p.id);
      budgetLeft -= best.cost;
      dayCost += best.cost;
      stops.push({
        place: best.p, travelMin: best.t, waitMin: best.wait, startMin: best.begin, durationMin: best.dur,
        reasons: reasonsFor(best.p, minat, best.t, fromStart, best.wait),
      });
      clock += best.t + best.wait + best.dur;
      here = { id: best.p.id, lat: num(best.p.lat), lng: num(best.p.lng) };
      fromStart = false;
    }

    if (lastDay && oleh.length) {
      const pick = olehFrom(here, clock, budgetLeft);
      if (pick) {
        const { dur } = pick;
        const cost = num(pick.p.biaya_min);
        used.add(pick.p.id);
        budgetLeft -= cost;
        dayCost += cost;
        stops.push({
          place: pick.p, travelMin: pick.t, waitMin: pick.wait, startMin: pick.begin, durationMin: dur,
          reasons: ['Oleh-oleh sebelum pulang', ...reasonsFor(pick.p, minat, pick.t, fromStart, pick.wait).filter((x) => !x.startsWith('Sesuai'))],
        });
        clock += pick.t + pick.wait + dur;
      }
    }

    totalCost += dayCost;
    plan.push({ day: d + 1, stops, endMin: DAY_START_MIN + clock, cost: dayCost });
  }

  return { days: plan, totalCost, leftover: budgetLeft };
}

// Tautan rute Google Maps untuk satu hari (titik awal -> semua tempat berurutan).
export function directionsUrl(start, stops) {
  if (!stops.length) return null;
  const pt = (p) => `${num(p.lat).toFixed(6)},${num(p.lng).toFixed(6)}`;
  const dest = stops[stops.length - 1].place;
  const via = stops.slice(0, -1).map((s) => pt(s.place)).join('|');
  const q = [`origin=${pt(start)}`, `destination=${pt(dest)}`, via ? `waypoints=${encodeURIComponent(via)}` : '', 'travelmode=driving']
    .filter(Boolean).join('&');
  return `https://www.google.com/maps/dir/?api=1&${q}`;
}
