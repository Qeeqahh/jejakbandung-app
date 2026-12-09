import * as SecureStore from 'expo-secure-store';
import {
  buildShareText, cleanCatatan, COST_NOTE, clampOrang, compactPlan, isValidSaved, loadSavedPlan, SAVED_PLAN_KEY, savePlan,
  totalForGroup,
} from '../src/utils/planShare';

const START = { id: 'start', lat: -6.9219, lng: 107.6069, label: 'Alun-Alun Bandung (pusat kota)' };
const place = (id, lat, lng) => ({
  id, nama: `Tempat ${id}`, tipe: 'aktivitas', kategori: 'sejarah', lat, lng, biaya_min: 10000, biaya_max: 20000,
  deskripsi: 'panjang sekali', skor_rating: 4.5, jumlah_ulasan: 3,
});
const PLAN = {
  totalCost: 30000,
  leftover: 0,
  days: [
    {
      day: 1, endMin: 720, cost: 20000,
      stops: [
        { place: place('a', -6.9211, 107.6098), startMin: 550, durationMin: 60, travelMin: 10, reasons: ['Gratis'] },
        { place: place('b', -6.9175, 107.6092), startMin: 620, durationMin: 60, travelMin: 10, reasons: [] },
      ],
    },
    { day: 2, endMin: 540, cost: 10000, stops: [] },
  ],
};

describe('jumlah orang dan catatan', () => {
  test('jumlah orang dibatasi 1 sampai 6', () => {
    expect(clampOrang(0)).toBe(1);
    expect(clampOrang(3)).toBe(3);
    expect(clampOrang(99)).toBe(6);
    expect(clampOrang('abc')).toBe(1);
  });
  test('biaya rombongan = biaya per orang x jumlah orang', () => {
    expect(totalForGroup(30000, 4)).toBe(120000);
    expect(totalForGroup(0, 4)).toBe(0);
    expect(totalForGroup(null, 2)).toBe(0);
  });
  test('catatan dirapikan dan dipotong 200 karakter', () => {
    expect(cleanCatatan('  bawa   anak\nkecil ')).toBe('bawa anak kecil');
    expect(cleanCatatan('x'.repeat(300))).toHaveLength(200);
    expect(cleanCatatan(undefined)).toBe('');
  });
});

describe('teks bagikan', () => {
  test('memuat jadwal, tautan rute Google Maps per hari, catatan, dan total rombongan', () => {
    const text = buildShareText({ plan: PLAN, start: START, days: 2, orang: 3, catatan: 'bawa anak kecil' });
    expect(text).toMatch(/Rencana Perjalanan JejakBandung \(2 hari\)/);
    expect(text).toMatch(/Rombongan: 3 orang/);
    expect(text).toMatch(/Catatan: bawa anak kecil/);
    expect(text).toMatch(/09\.10 {2}Tempat a/);
    expect(text).toMatch(/Rute Google Maps: https:\/\/www\.google\.com\/maps\/dir\/\?api=1&origin=/);
    expect(text).toMatch(/Total 3 orang: Rp\s?90\.000/);
  });
  test('hari tanpa tempat tidak diberi tautan; satu orang tanpa baris rombongan', () => {
    const text = buildShareText({ plan: PLAN, start: START, days: 2 });
    expect(text.match(/Rute Google Maps/g)).toHaveLength(1);
    expect(text).not.toMatch(/Rombongan/);
    expect(text).not.toMatch(/Catatan/);
    expect(text).not.toMatch(/Hanya tempat/);
  });

  test('menyebut kebutuhan rombongan dan keterangan biaya minimum', () => {
    const text = buildShareText({ plan: PLAN, start: START, days: 2, ramahAnak: true, ramahLansia: true });
    expect(text).toMatch(/Hanya tempat ramah anak dan ramah lansia/);
    expect(text).toMatch(/Perkiraan biaya minimum/);
    expect(text).toContain(COST_NOTE);
  });
});

describe('simpan rencana', () => {
  const params = { days: 2, budget: 300000, minat: ['sejarah'], startMode: 'center', orang: 2, catatan: ' bawa anak ', excluded: ['x'] };

  test('bentuk ringkas hanya menyimpan field yang dipakai layar', () => {
    const d = compactPlan({ plan: PLAN, start: START, params }, new Date('2026-12-10T08:00:00Z'));
    expect(isValidSaved(d)).toBe(true);
    expect(d.savedAt).toBe('2026-12-10T08:00:00.000Z');
    expect(d.params.catatan).toBe('bawa anak');
    expect(d.params.excluded).toEqual(['x']);
    expect(d.params.ramahAnak).toBe(false);
    expect(compactPlan({ plan: PLAN, start: START, params: { ...params, ramahAnak: true } }).params.ramahAnak).toBe(true);
    const p = d.plan.days[0].stops[0].place;
    expect(p.nama).toBe('Tempat a');
    expect(p.deskripsi).toBeUndefined();
    expect(p.skor_rating).toBeUndefined();
    expect(d.plan.days[0].stops[0].reasons).toEqual(['Gratis']);
  });

  test('disimpan ke SecureStore lalu bisa dibaca lagi', async () => {
    const d = compactPlan({ plan: PLAN, start: START, params });
    await savePlan(d);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(SAVED_PLAN_KEY, JSON.stringify(d));
    SecureStore.getItemAsync.mockResolvedValueOnce(JSON.stringify(d));
    expect(await loadSavedPlan()).toEqual(d);
  });

  test('data tersimpan rusak atau versi lain diabaikan tanpa galat', async () => {
    SecureStore.getItemAsync.mockResolvedValueOnce('{bukan json');
    expect(await loadSavedPlan()).toBeNull();
    SecureStore.getItemAsync.mockResolvedValueOnce(JSON.stringify({ v: 99, plan: { days: [] } }));
    expect(await loadSavedPlan()).toBeNull();
    SecureStore.getItemAsync.mockRejectedValueOnce(new Error('keystore'));
    expect(await loadSavedPlan()).toBeNull();
  });
});
