import { openWindow, parseJamBuka } from '../src/utils/hours';
import { buildItinerary, DAY_START_MIN } from '../src/utils/itinerary';

const H = (h, m = 0) => h * 60 + m;
const START = { id: 'start', lat: -6.9219, lng: 107.6069 };
const P = (id, o = {}) => ({
  id, nama: id, tipe: 'aktivitas', kategori: 'sejarah', lat: -6.92, lng: 107.61, biaya_min: 0, biaya_max: 0,
  durasi_menit: 60, skor_rating: 4, jumlah_ulasan: 5, hidden_gem: false, ...o,
});
const tenMin = () => 10;

describe('parseJamBuka (teks jam_buka katalog)', () => {
  test('rentang jam pasti, ambil rentang pertama', () => {
    expect(parseJamBuka('Selasa-Minggu 08.00-16.00, Senin tutup')).toEqual({ open: H(8), close: H(16), exact: true });
    expect(parseJamBuka('Sen-Kam 08.00-13.00, Jum 08.00-10.00')).toEqual({ open: H(8), close: H(13), exact: true });
    expect(parseJamBuka('08.30-17.00')).toEqual({ open: H(8, 30), close: H(17), exact: true });
  });
  test('24 jam dan teks yang tidak terbaca tidak membatasi', () => {
    expect(parseJamBuka('24 jam')).toEqual({ open: 0, close: H(24), exact: true });
    expect(openWindow({ jam_buka: '24 jam' })).toBeNull();
    expect(openWindow({ jam_buka: 'Taman setiap hari; museum cek jadwal resmi' })).toBeNull();
    expect(openWindow({})).toBeNull();
  });
  test('kata waktu menjadi perkiraan', () => {
    expect(parseJamBuka('Pagi-sore (cek jadwal resmi)')).toEqual({ open: H(8), close: H(18), exact: false });
    expect(parseJamBuka('Siang-malam')).toEqual({ open: H(10), close: H(21), exact: false });
    expect(parseJamBuka('Mulai 11.00 hingga malam (cek jadwal resmi)')).toEqual({ open: H(11), close: H(21), exact: false });
    expect(parseJamBuka('Siang hari (cek tiap toko)')).toEqual({ open: H(9), close: H(17), exact: false });
    expect(parseJamBuka('Sore (pertunjukan terjadwal)')).toEqual({ open: H(15), close: H(18), exact: false });
  });
});

describe('buildItinerary memperhatikan jam buka', () => {
  test('tempat yang tutup sebelum kunjungan selesai tidak dipilih', () => {
    // Tutup 09.30, kunjungan 60 menit mulai 09.10 tidak muat.
    const plan = buildItinerary([P('tutup', { jam_buka: '07.00-09.30', skor_rating: 5 }), P('buka')], { days: 1, start: START, travelMin: tenMin });
    const ids = plan.days[0].stops.map((s) => s.place.id);
    expect(ids).toEqual(['buka']);
  });

  test('tiba sebelum buka: menunggu, dan jam mulai mengikuti jam buka', () => {
    const plan = buildItinerary([P('siang', { jam_buka: '10.00-16.00' })], { days: 1, start: START, travelMin: tenMin });
    const s = plan.days[0].stops[0];
    expect(s.startMin).toBe(H(10));
    expect(s.waitMin).toBe(H(10) - (DAY_START_MIN + 10));
    expect(s.reasons).toEqual(expect.arrayContaining(['Buka 10.00-16.00', 'Menunggu buka 50 menit']));
  });

  test('yang sudah buka didahulukan daripada yang harus ditunggu', () => {
    const plan = buildItinerary([P('nanti', { jam_buka: '11.00-16.00', skor_rating: 4.2 }), P('sekarang', { skor_rating: 4 })],
      { days: 1, start: START, travelMin: tenMin });
    expect(plan.days[0].stops.map((s) => s.place.id)).toEqual(['sekarang', 'nanti']);
    expect(plan.days[0].stops[1].startMin).toBe(H(11));
  });

  test('oleh-oleh penutup juga harus masih buka', () => {
    const places = [P('a', { durasi_menit: 400 }),
      P('toko-pagi', { tipe: 'oleh-oleh', kategori: 'makanan', durasi_menit: 30, jam_buka: '08.00-12.00' }),
      P('toko-malam', { tipe: 'oleh-oleh', kategori: 'makanan', durasi_menit: 30, jam_buka: 'Pagi-malam', skor_rating: 3 })];
    const plan = buildItinerary(places, { days: 1, start: START, travelMin: tenMin });
    const last = plan.days[0].stops[plan.days[0].stops.length - 1];
    expect(last.place.id).toBe('toko-malam');
  });

  test('hari terakhir: tempat yang membuat toko oleh-oleh tak terjangkau dilewati', () => {
    // Waktu tempuh 10 menit, kecuali dari 'jauh' ke toko: 60 menit.
    const travel = (a, b) => (a.id === 'jauh' && b.id === 'toko' ? 60 : 10);
    const places = [P('a', { durasi_menit: 360, skor_rating: 5 }), P('jauh', { durasi_menit: 30, skor_rating: 4.5 }), P('dekat', { durasi_menit: 30, skor_rating: 3 }),
      P('toko', { tipe: 'oleh-oleh', kategori: 'makanan', durasi_menit: 30 })];
    const plan = buildItinerary(places, { days: 1, start: START, travelMin: travel });
    const ids = plan.days[0].stops.map((s) => s.place.id);
    expect(ids).not.toContain('jauh');
    expect(ids[ids.length - 1]).toBe('toko');
    expect(plan.days[0].endMin - DAY_START_MIN).toBeLessThanOrEqual(8 * 60);
  });
});
