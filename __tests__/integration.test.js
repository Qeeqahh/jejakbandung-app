// Uji layar untuk fitur integrasi (Tugas 3): seksi mitra di Detail Tempat dan Rencana Perjalanan.
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { LearningSpotsSection, TransitSection } from '../src/components/PartnerSections';
import PlanScreen from '../src/screens/PlanScreen';
import PartnerService from '../src/services/PartnerService';
import ApiService from '../src/services/ApiService';

jest.mock('../src/context/AuthContext', () => ({ useAuth: () => ({ user: { minat: ['sejarah'] } }) }));

const PLACE = { id: 'p1', nama: 'Museum Konferensi Asia Afrika', lat: -6.9211, lng: 107.6098 };

afterEach(() => jest.restoreAllMocks());

describe('LearningSpotsSection', () => {
  test('menampilkan titik belajar LokaCerita terdekat', async () => {
    jest.spyOn(PartnerService, 'getNearbyLearningSpots').mockResolvedValue({
      source: 'live', items: [{ id: 'gedung-merdeka', name: 'Gedung Merdeka', address: 'Jl. Asia Afrika No. 65', distanceM: 60 }],
    });
    const { findByText, queryByTestId } = await render(<LearningSpotsSection place={PLACE} />);
    expect(await findByText('Gedung Merdeka')).toBeTruthy();
    expect(queryByTestId('lokacerita-source')).toBeNull();
  });

  test('data contoh diberi label saat LokaCerita mati', async () => {
    jest.spyOn(PartnerService, 'getNearbyLearningSpots').mockResolvedValue({
      source: 'mock', items: [{ id: 'km-0', name: 'Titik Nol Kilometer', address: 'Jl. Asia Afrika', distanceM: 150 }],
    });
    const { findByTestId, getByText } = await render(<LearningSpotsSection place={PLACE} />);
    expect(await findByTestId('lokacerita-source')).toBeTruthy();
    expect(getByText(/data contoh, bukan data langsung/)).toBeTruthy();
    expect(getByText('Titik Nol Kilometer')).toBeTruthy();
  });

  test('galat LokaCerita menampilkan pesan dan tombol coba lagi tanpa crash', async () => {
    const spy = jest.spyOn(PartnerService, 'getNearbyLearningSpots')
      .mockRejectedValueOnce(new Error('Akses ke LokaCerita ditolak.'))
      .mockResolvedValueOnce({ source: 'live', items: [] });
    const { findByTestId, getByText } = await render(<LearningSpotsSection place={PLACE} />);
    expect(await findByTestId('lokacerita-error')).toBeTruthy();
    await fireEvent.press(getByText('Coba lagi'));
    expect(await findByTestId('lokacerita-empty')).toBeTruthy();
    expect(spy).toHaveBeenCalledTimes(2);
  });
});

describe('TransitSection', () => {
  test('menampilkan halte, tarif, dan bus berikutnya dengan kepadatan', async () => {
    jest.spyOn(PartnerService, 'getTransitInfo').mockResolvedValue({
      source: 'live',
      stops: [{ id: 's1', name: 'Museum Pos Indonesia', corridor: { code: 'FD-1' }, toward: 'Pasar Baru ABC', distance_m: 119 }],
      arrivals: [{ vehicle_id: 'v1', plate_number: 'D 1982 AE', eta_min: 6, crowd_status: 'RED', load_factor: 84 }],
      corridor: { fare: 4900, operating_hours: '04:30 - 20:00 WIB' },
    });
    const { findByText, getByText } = await render(<TransitSection place={PLACE} />);
    expect(await findByText('Museum Pos Indonesia')).toBeTruthy();
    expect(getByText(/Tarif Rp 4\.900/)).toBeTruthy();
    expect(getByText(/± 6 menit/)).toBeTruthy();
    expect(getByText(/Penuh \(84%\)/)).toBeTruthy();
  });

  test('tanpa halte dalam radius menampilkan kondisi kosong', async () => {
    jest.spyOn(PartnerService, 'getTransitInfo').mockResolvedValue({ source: 'live', stops: [], arrivals: [], corridor: null });
    const { findByTestId } = await render(<TransitSection place={PLACE} />);
    expect(await findByTestId('transitku-empty')).toBeTruthy();
  });
});

describe('PlanScreen', () => {
  const places = [
    { id: 'kaa', nama: 'Museum Konferensi Asia Afrika', tipe: 'aktivitas', kategori: 'sejarah', lat: -6.9211, lng: 107.6098, biaya_min: 0, biaya_max: 10000, durasi_menit: 75, skor_rating: 4.6, jumlah_ulasan: 2 },
    { id: 'braga', nama: 'Jalan Braga', tipe: 'aktivitas', kategori: 'kafe-foto', lat: -6.9175, lng: 107.6092, biaya_min: 0, biaya_max: 100000, durasi_menit: 120, skor_rating: 4.5, jumlah_ulasan: 12 },
  ];

  test('menyusun rencana dari API sendiri + OSRM + LokaCerita + TransitKu', async () => {
    jest.spyOn(ApiService, 'getPlaces').mockResolvedValue({ items: places });
    jest.spyOn(PartnerService, 'getTravelMatrix').mockResolvedValue({ source: 'osrm', minutes: [[0, 10, 12], [10, 0, 8], [12, 8, 0]] });
    jest.spyOn(PartnerService, 'getLearningSpots').mockResolvedValue({
      source: 'live', items: [{ id: 'gedung-merdeka', name: 'Gedung Merdeka', lat: -6.92114, lng: 107.60922 }],
    });
    jest.spyOn(PartnerService, 'getNearbyStops').mockResolvedValue({
      source: 'mock', items: [{ id: 's1', name: 'Halte terdekat (contoh)', corridor: { code: 'FD-1' }, distance_m: 120 }],
    });
    const { getByTestId, findByTestId, getByText, getAllByText } = await render(<PlanScreen navigation={{ navigate: jest.fn() }} />);
    await fireEvent.press(getByTestId('btn-susun'));
    expect(await findByTestId('plan-result')).toBeTruthy();
    expect(getByText('Museum Konferensi Asia Afrika')).toBeTruthy();
    expect(getByText(/Cerita LokaCerita: Gedung Merdeka/)).toBeTruthy();
    expect(getAllByText(/Halte MJT terdekat/).length).toBeGreaterThan(0);
    expect(getByTestId('plan-transit-source')).toBeTruthy();
    expect(getByTestId('travel-source').props.children).toMatch(/OSRM/);
  });

  test('semua layanan mitra gagal: rencana tetap tersusun dari katalog sendiri', async () => {
    jest.spyOn(ApiService, 'getPlaces').mockResolvedValue({ items: places });
    jest.spyOn(PartnerService, 'getTravelMatrix').mockResolvedValue({ source: 'estimate', minutes: [[0, 10, 12], [10, 0, 8], [12, 8, 0]] });
    jest.spyOn(PartnerService, 'getLearningSpots').mockRejectedValue(new Error('down'));
    jest.spyOn(PartnerService, 'getNearbyStops').mockRejectedValue(new Error('down'));
    const { getByTestId, findByTestId, getByText } = await render(<PlanScreen navigation={{ navigate: jest.fn() }} />);
    await fireEvent.press(getByTestId('btn-susun'));
    expect(await findByTestId('plan-result')).toBeTruthy();
    expect(getByText('Jalan Braga')).toBeTruthy();
    expect(getByText(/Sebagian info halte TransitKu/)).toBeTruthy();
    expect(getByTestId('travel-source').props.children).toMatch(/perkiraan/);
  });

  test('katalog JejakBandung gagal dimuat: tampil galat dengan coba lagi', async () => {
    jest.spyOn(ApiService, 'getPlaces').mockRejectedValue(new Error('Tidak dapat terhubung ke server.'));
    const { getByTestId } = await render(<PlanScreen navigation={{ navigate: jest.fn() }} />);
    await fireEvent.press(getByTestId('btn-susun'));
    await waitFor(() => expect(getByTestId('error-view')).toBeTruthy());
  });
});
