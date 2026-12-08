jest.mock('../src/config', () => ({
  ...jest.requireActual('../src/config'),
  LOKACERITA_KEY: 'test-key',
  TRANSITKU_KEY: 'test-key',
}));

import PartnerService, { clearPartnerCache, partnerGet } from '../src/services/PartnerService';

const ok = (data, status = 200) => ({ ok: true, status, json: async () => data });
const fail = (status) => ({ ok: false, status, json: async () => { throw new Error('html'); } });

const LOCS = {
  items: [
    { id: 'gedung-merdeka', nameId: 'Gedung Merdeka', nameEn: 'Merdeka Building', address: 'Jl. Asia Afrika No. 65', category: 'history', latitude: -6.92114, longitude: 107.60922, radiusM: 100 },
    { id: 'km-0', nameId: 'Titik Nol Kilometer', address: 'Jl. Asia Afrika', category: 'history', latitude: -6.92138, longitude: 107.61117, radiusM: 100 },
  ],
};
const MUSEUM_KAA = { id: 'p1', lat: -6.9211, lng: 107.6098 };
const GEDUNG_SATE = { id: 'p2', lat: -6.9025, lng: 107.6191 };

beforeEach(() => {
  global.fetch = jest.fn();
  clearPartnerCache();
});

describe('LokaCerita', () => {
  test('memanggil /locations dengan header X-API-Key dan city=bandung', async () => {
    fetch.mockResolvedValue(ok(LOCS));
    const r = await PartnerService.getLearningSpots();
    const [url, opts] = fetch.mock.calls[0];
    expect(url).toMatch(/\/locations\?city=bandung$/);
    expect(opts.headers['X-API-Key']).toBe('test-key');
    expect(r.source).toBe('live');
    expect(r.items[0]).toMatchObject({ id: 'gedung-merdeka', name: 'Gedung Merdeka', lat: -6.92114 });
  });

  test('titik belajar terdekat difilter radius dan diurutkan dari yang terdekat', async () => {
    fetch.mockResolvedValue(ok(LOCS));
    const near = await PartnerService.getNearbyLearningSpots(MUSEUM_KAA, 1000);
    expect(near.items.map((i) => i.id)).toEqual(['gedung-merdeka', 'km-0']);
    expect(near.items[0].distanceM).toBeLessThan(100);
    clearPartnerCache();
    fetch.mockResolvedValue(ok(LOCS));
    const far = await PartnerService.getNearbyLearningSpots(GEDUNG_SATE, 1000);
    expect(far.items).toHaveLength(0);
  });

  test('LokaCerita mati (Cloudflare 530) dan cache kosong: data contoh berlabel mock', async () => {
    fetch.mockResolvedValue(fail(530));
    const r = await PartnerService.getLearningSpots();
    expect(r.source).toBe('mock');
    expect(r.items.length).toBeGreaterThan(0);
  });

  test('LokaCerita mati setelah pernah berhasil: memakai data tersimpan', async () => {
    fetch.mockResolvedValueOnce(ok(LOCS));
    await PartnerService.getLearningSpots();
    fetch.mockRejectedValueOnce(new TypeError('Network request failed'));
    const r = await PartnerService.getLearningSpots();
    expect(r.source).toBe('cache');
    expect(r.items).toHaveLength(2);
  });

  test('key ditolak (401) tidak disamarkan dengan data contoh', async () => {
    fetch.mockResolvedValue(fail(401));
    await expect(PartnerService.getLearningSpots()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
});

describe('TransitKu', () => {
  const NEARBY = {
    lat: -6.9025, lng: 107.6191, radius_m: 800,
    items: [{ id: 's1', name: 'Museum Pos Indonesia', corridor: { id: 'c1', code: 'FD-1', name: 'MJT FD-1' }, toward: 'Pasar Baru ABC', distance_m: 119 }],
  };
  const ARR = { items: [{ vehicle_id: 'v1', plate_number: 'D 1982 AE', eta_min: 6, crowd_status: 'RED', load_factor: 84 }] };
  const COR = { items: [{ id: 'c1', code: 'FD-1', fare: 4900, operating_hours: '04:30 - 20:00 WIB' }] };

  test('getTransitInfo menggabungkan halte terdekat, kedatangan, dan tarif koridor', async () => {
    fetch.mockImplementation(async (url) => {
      if (url.includes('/stops/nearby')) return ok(NEARBY);
      if (url.includes('/arrivals')) return ok(ARR);
      if (url.includes('/corridors')) return ok(COR);
      return fail(404);
    });
    const info = await PartnerService.getTransitInfo(GEDUNG_SATE);
    expect(fetch.mock.calls[0][0]).toContain('/stops/nearby?lat=-6.9025&lng=107.6191&radius=800&limit=3');
    expect(info.source).toBe('live');
    expect(info.stops[0].name).toBe('Museum Pos Indonesia');
    expect(info.arrivals[0]).toMatchObject({ eta_min: 6, crowd_status: 'RED' });
    expect(info.corridor.fare).toBe(4900);
  });

  test('kedatangan gagal 404: halte tetap tampil tanpa kedatangan', async () => {
    fetch.mockImplementation(async (url) => {
      if (url.includes('/stops/nearby')) return ok(NEARBY);
      if (url.includes('/corridors')) return ok(COR);
      return fail(404);
    });
    const info = await PartnerService.getTransitInfo(GEDUNG_SATE);
    expect(info.stops).toHaveLength(1);
    expect(info.arrivals).toEqual([]);
  });

  test('TransitKu timeout: data contoh berlabel mock, aplikasi tidak crash', async () => {
    fetch.mockImplementation((url, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => {
        const e = new Error('aborted');
        e.name = 'AbortError';
        reject(e);
      });
    }));
    jest.useFakeTimers();
    const p = partnerGet('transitku', '/stops/nearby', { query: { lat: 1, lng: 2 }, mockFn: () => ({ items: ['contoh'] }), timeoutMs: 50 });
    jest.advanceTimersByTime(60);
    jest.useRealTimers();
    const r = await p;
    expect(r.source).toBe('mock');
    expect(r.error.code).toBe('TIMEOUT');
  });

  test('429 dari TransitKu dipetakan ke RATE_LIMIT bila tanpa data cadangan', async () => {
    fetch.mockResolvedValue(fail(429));
    await expect(partnerGet('transitku', '/corridors')).rejects.toMatchObject({ code: 'RATE_LIMIT' });
  });
});

describe('OSRM', () => {
  const pts = [{ id: 'start', lat: -6.92, lng: 107.6 }, { id: 'a', lat: -6.9, lng: 107.62 }];

  test('memakai durasi OSRM (detik ke menit + 5 menit singgah)', async () => {
    fetch.mockResolvedValue(ok({ code: 'Ok', durations: [[0, 600], [660, 0]] }));
    const r = await PartnerService.getTravelMatrix(pts);
    expect(fetch.mock.calls[0][0]).toContain('/table/v1/driving/107.600000,-6.920000;107.620000,-6.900000');
    expect(r.source).toBe('osrm');
    expect(r.minutes[0][1]).toBe(15);
    expect(r.minutes[1][0]).toBe(16);
  });

  test('OSRM gagal: jatuh ke perkiraan jarak', async () => {
    fetch.mockRejectedValue(new TypeError('Network request failed'));
    const r = await PartnerService.getTravelMatrix(pts);
    expect(r.source).toBe('estimate');
    expect(r.minutes[0][1]).toBeGreaterThan(5);
  });
});
