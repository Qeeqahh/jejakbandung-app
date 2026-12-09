import ApiService, { ApiError, buildQuery, clearCache, setAuthToken, setUnauthorizedHandler } from '../src/services/ApiService';

const ok = (data, status = 200) => ({ ok: true, status, json: async () => data });
const fail = (status, data) => ({ ok: false, status, json: async () => data });

beforeEach(() => {
  global.fetch = jest.fn();
  setAuthToken(null);
  setUnauthorizedHandler(null);
  clearCache();
});

describe('buildQuery', () => {
  test('meng-encode dan membuang nilai kosong', () => {
    expect(buildQuery({ filter: "(nama~'a b')", page: 1, x: undefined, y: '' })).toBe("?filter=(nama~'a%20b')&page=1");
  });
});

describe('ApiService', () => {
  test('login mengirim identity+password dan tanpa header Authorization', async () => {
    fetch.mockResolvedValue(ok({ token: 't', record: { id: 'u1' } }));
    const r = await ApiService.login('a@b.co', 'secret123');
    expect(r.token).toBe('t');
    const [url, opts] = fetch.mock.calls[0];
    expect(url).toMatch(/\/auth\/login$/);
    expect(JSON.parse(opts.body)).toEqual({ identity: 'a@b.co', password: 'secret123' });
    expect(opts.headers.Authorization).toBeUndefined();
  });

  test('menyertakan Bearer token setelah setAuthToken', async () => {
    setAuthToken('abc');
    fetch.mockResolvedValue(ok({ items: [] }));
    await ApiService.getPopular();
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer abc');
    // Terpopuler = paling banyak diulas, lalu skor tertinggi
    expect(decodeURIComponent(fetch.mock.calls[0][0])).toContain('sort=-jumlah_ulasan,-skor_rating');
  });

  test('getHiddenGems memakai filter hidden_gem', async () => {
    fetch.mockResolvedValue(ok({ items: [] }));
    await ApiService.getHiddenGems();
    expect(decodeURIComponent(fetch.mock.calls[0][0])).toContain('(hidden_gem=true)');
  });

  test('getForYou menyusun filter dari minat', async () => {
    fetch.mockResolvedValue(ok({ items: [] }));
    await ApiService.getForYou(['alam', 'sejarah']);
    expect(decodeURIComponent(fetch.mock.calls[0][0])).toContain("(kategori='alam' || kategori='sejarah')");
  });

  test('400 dengan pesan server dipetakan ke ApiError BAD_REQUEST', async () => {
    fetch.mockResolvedValue(fail(400, { message: 'Posisi di luar Kota Bandung.', data: {} }));
    await expect(ApiService.createCheckin({ place: 'p', lat: 0, lng: 0 })).rejects.toMatchObject({
      code: 'BAD_REQUEST', message: 'Posisi di luar Kota Bandung.',
    });
  });

  test('galat per kolom dari server dibawa di fieldErrors', async () => {
    fetch.mockResolvedValue(fail(400, { message: 'Failed', data: { email: { code: 'x', message: 'Email sudah dipakai.' } } }));
    await expect(ApiService.register({ name: 'A', email: 'a@b.co', password: '12345678' })).rejects.toMatchObject({
      fieldErrors: { email: 'Email sudah dipakai.' },
    });
  });

  test('401 memanggil handler logout dan melempar UNAUTHORIZED', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    setAuthToken('expired');
    fetch.mockResolvedValue(fail(401, { message: 'x' }));
    await expect(ApiService.getPopular()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test('401 pada login (tanpa token) tidak memicu logout', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    fetch.mockResolvedValue(fail(400, { message: 'salah' }));
    await expect(ApiService.login('a@b.co', 'x')).rejects.toBeInstanceOf(ApiError);
    expect(handler).not.toHaveBeenCalled();
  });

  test('429 dan 5xx punya pesan jelas', async () => {
    fetch.mockResolvedValueOnce(fail(429, {}));
    await expect(ApiService.getPopular()).rejects.toMatchObject({ code: 'RATE_LIMIT' });
    fetch.mockResolvedValueOnce(fail(503, {}));
    await expect(ApiService.getHiddenGems()).rejects.toMatchObject({ code: 'SERVER' });
  });

  test('server tidak terjangkau -> NETWORK dengan pesan Indonesia', async () => {
    fetch.mockRejectedValue(new TypeError('Network request failed'));
    await expect(ApiService.getPopular()).rejects.toMatchObject({ code: 'NETWORK', message: expect.stringMatching(/terhubung/i) });
  });

  test('timeout -> TIMEOUT', async () => {
    const err = new Error('aborted');
    err.name = 'AbortError';
    fetch.mockRejectedValue(err);
    await expect(ApiService.getPopular()).rejects.toMatchObject({ code: 'TIMEOUT' });
  });

  test('server mati: memakai data cache GET sebelumnya (aplikasi tidak crash)', async () => {
    fetch.mockResolvedValueOnce(ok({ items: [{ id: '1' }] }));
    await ApiService.getPopular();
    fetch.mockRejectedValueOnce(new TypeError('Network request failed'));
    const res = await ApiService.getPopular();
    expect(res._cached).toBe(true);
    expect(res.items).toHaveLength(1);
  });

  test('204 (hapus) tidak error', async () => {
    fetch.mockResolvedValue({ ok: true, status: 204, json: async () => { throw new Error('no body'); } });
    await expect(ApiService.createReview({})).resolves.toBeNull();
  });
});
