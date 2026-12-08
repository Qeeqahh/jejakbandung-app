import { buildItinerary, directionsUrl, formatJam, DAY_START_MIN } from '../src/utils/itinerary';
import { estimateTravelMin, formatJarak, haversineM, inBandung } from '../src/utils/geo';

const START = { id: 'start', lat: -6.9219, lng: 107.6069 };
const P = (id, o = {}) => ({
  id, nama: id, tipe: 'aktivitas', kategori: 'sejarah', lat: -6.92, lng: 107.61, biaya_min: 0, biaya_max: 0,
  durasi_menit: 90, skor_rating: 4, jumlah_ulasan: 5, hidden_gem: false, ...o,
});
const flat = (plan) => plan.days.flatMap((d) => d.stops.map((s) => s.place.id));
const tenMin = () => 10;

describe('geo', () => {
  test('haversine Gedung Sate ke Museum Geologi sekitar 300 m', () => {
    const m = haversineM(-6.9025, 107.6191, -6.9007, 107.6214);
    expect(m).toBeGreaterThan(250);
    expect(m).toBeLessThan(400);
  });
  test('batas Kota Bandung', () => {
    expect(inBandung(-6.9025, 107.6191)).toBe(true);
    expect(inBandung(-6.81, 107.62)).toBe(true);
    expect(inBandung(-6.6, 106.8)).toBe(false);
  });
  test('perkiraan waktu tempuh minimal 5 menit dan bertambah dengan jarak', () => {
    const a = { lat: -6.92, lng: 107.6 };
    expect(estimateTravelMin(a, a)).toBe(5);
    expect(estimateTravelMin(a, { lat: -6.9, lng: 107.65 })).toBeGreaterThan(estimateTravelMin(a, { lat: -6.91, lng: 107.61 }));
  });
  test('format jarak', () => {
    expect(formatJarak(120)).toBe('120 m');
    expect(formatJarak(1530)).toBe('1,5 km');
  });
});

describe('buildItinerary', () => {
  test('hanya memakai kandidat dari katalog dan tidak ada tempat ganda', () => {
    const places = [P('a'), P('b'), P('c'), P('d'), P('e')];
    const plan = buildItinerary(places, { days: 2, start: START, travelMin: tenMin });
    const ids = flat(plan);
    expect(ids.every((id) => places.some((p) => p.id === id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('setiap hari muat dalam 8 jam dan dimulai 09.00', () => {
    const places = Array.from({ length: 10 }, (_, i) => P(`p${i}`, { durasi_menit: 120 }));
    const plan = buildItinerary(places, { days: 2, start: START, travelMin: tenMin });
    plan.days.forEach((d) => {
      expect(d.endMin - DAY_START_MIN).toBeLessThanOrEqual(8 * 60);
      if (d.stops.length) expect(d.stops[0].startMin).toBe(DAY_START_MIN + 10);
    });
    // 3 x (10 + 120) = 390 menit muat, yang keempat tidak.
    expect(plan.days[0].stops).toHaveLength(3);
  });

  test('total biaya tidak melebihi budget', () => {
    const places = [P('mahal', { biaya_min: 250000, skor_rating: 5 }), P('sedang', { biaya_min: 80000 }), P('gratis')];
    const plan = buildItinerary(places, { days: 1, budget: 100000, start: START, travelMin: tenMin });
    expect(plan.totalCost).toBeLessThanOrEqual(100000);
    expect(flat(plan)).not.toContain('mahal');
    expect(flat(plan)).toEqual(expect.arrayContaining(['sedang', 'gratis']));
  });

  test('tempat sesuai minat didahulukan dan diberi alasan', () => {
    const places = [P('museum', { kategori: 'sejarah', skor_rating: 4 }), P('taman', { kategori: 'alam', skor_rating: 4.4 })];
    const plan = buildItinerary(places, { days: 1, minat: ['sejarah'], start: START, travelMin: tenMin });
    const first = plan.days[0].stops[0];
    expect(first.place.id).toBe('museum');
    expect(first.reasons).toContain('Sesuai minat sejarah');
  });

  test('tempat jauh kalah dari tempat dekat dengan skor sama', () => {
    const places = [P('jauh'), P('dekat')];
    const travel = (a, b) => (b.id === 'jauh' ? 60 : 5);
    const plan = buildItinerary(places, { days: 1, start: START, travelMin: travel });
    expect(plan.days[0].stops[0].place.id).toBe('dekat');
  });

  test('hari terakhir ditutup dengan oleh-oleh', () => {
    const places = [P('a'), P('b'), P('kue', { tipe: 'oleh-oleh', kategori: 'makanan', durasi_menit: 30 })];
    const plan = buildItinerary(places, { days: 1, start: START, travelMin: tenMin });
    const last = plan.days[0].stops[plan.days[0].stops.length - 1];
    expect(last.place.id).toBe('kue');
    expect(last.reasons[0]).toBe('Oleh-oleh sebelum pulang');
  });

  test('tanpa kandidat yang cocok menghasilkan hari kosong, bukan galat', () => {
    const plan = buildItinerary([P('mahal', { biaya_min: 999999 })], { days: 1, budget: 0, start: START, travelMin: tenMin });
    expect(plan.days[0].stops).toHaveLength(0);
    expect(plan.totalCost).toBe(0);
  });

  test('hasil deterministik untuk masukan yang sama', () => {
    const places = [P('x'), P('y'), P('z')];
    const a = buildItinerary(places, { days: 1, start: START, travelMin: tenMin });
    const b = buildItinerary(places, { days: 1, start: START, travelMin: tenMin });
    expect(flat(a)).toEqual(flat(b));
  });
});

describe('formatJam dan directionsUrl', () => {
  test('format jam', () => {
    expect(formatJam(9 * 60)).toBe('09.00');
    expect(formatJam(13 * 60 + 5)).toBe('13.05');
  });
  test('rute Google Maps memakai titik awal, singgahan, dan tujuan', () => {
    const stops = [{ place: P('a', { lat: -6.91, lng: 107.6 }) }, { place: P('b', { lat: -6.9, lng: 107.62 }) }];
    const url = directionsUrl(START, stops);
    expect(url).toContain('origin=-6.921900,107.606900');
    expect(url).toContain('destination=-6.900000,107.620000');
    expect(decodeURIComponent(url)).toContain('waypoints=-6.910000,107.600000');
    expect(directionsUrl(START, [])).toBeNull();
  });
});
