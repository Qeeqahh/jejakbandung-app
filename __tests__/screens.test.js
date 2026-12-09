import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import LoginScreen from '../src/screens/LoginScreen';
import WriteReviewScreen from '../src/screens/WriteReviewScreen';
import { Linking } from 'react-native';
import PlaceCard, { PhotoCredit, PlacePhoto } from '../src/components/PlaceCard';
import { ErrorView, EmptyView, LoadingView } from '../src/components/StateViews';
import ApiService, { ApiError } from '../src/services/ApiService';

const mockLogin = jest.fn();
jest.mock('../src/context/AuthContext', () => ({ useAuth: () => ({ login: mockLogin }) }));

describe('LoginScreen', () => {
  beforeEach(() => mockLogin.mockReset());

  test('submit kosong menampilkan galat validasi dan tidak memanggil login', async () => {
    const { getByTestId, findByText } = await render(<LoginScreen navigation={{ navigate: jest.fn() }} />);
    await fireEvent.press(getByTestId('btn-login'));
    expect(await findByText('Email wajib diisi.')).toBeTruthy();
    expect(await findByText('Password wajib diisi.')).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  test('isian valid memanggil login', async () => {
    mockLogin.mockResolvedValue();
    const { getByTestId } = await render(<LoginScreen navigation={{ navigate: jest.fn() }} />);
    await fireEvent.changeText(getByTestId('input-email'), 'demo@jejakbandung.id');
    await fireEvent.changeText(getByTestId('input-password'), 'Demo12345');
    await fireEvent.press(getByTestId('btn-login'));
    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith('demo@jejakbandung.id', 'Demo12345'));
  });

  test('login gagal (400) menampilkan pesan email atau password salah', async () => {
    mockLogin.mockRejectedValue(new ApiError('x', { status: 400, code: 'BAD_REQUEST' }));
    const { getByTestId, findByTestId } = await render(<LoginScreen navigation={{ navigate: jest.fn() }} />);
    await fireEvent.changeText(getByTestId('input-email'), 'a@b.co');
    await fireEvent.changeText(getByTestId('input-password'), 'salahsalah');
    await fireEvent.press(getByTestId('btn-login'));
    const err = await findByTestId('server-error');
    expect(err.props.children).toMatch(/salah/i);
  });

  test('server tidak terjangkau menampilkan pesan jelas, tidak crash', async () => {
    mockLogin.mockRejectedValue(new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internetmu.', { code: 'NETWORK' }));
    const { getByTestId, findByTestId } = await render(<LoginScreen navigation={{ navigate: jest.fn() }} />);
    await fireEvent.changeText(getByTestId('input-email'), 'a@b.co');
    await fireEvent.changeText(getByTestId('input-password'), 'x');
    await fireEvent.press(getByTestId('btn-login'));
    expect((await findByTestId('server-error')).props.children).toMatch(/terhubung/i);
  });
});

describe('WriteReviewScreen', () => {
  const place = { id: 'p1', nama: 'Museum Geologi' };
  const nav = { goBack: jest.fn() };

  test('tanpa rating dan komentar menampilkan galat validasi', async () => {
    const spy = jest.spyOn(ApiService, 'createReview');
    const { getByTestId, findByText } = await render(<WriteReviewScreen route={{ params: { place } }} navigation={nav} />);
    await fireEvent.press(getByTestId('btn-submit-review'));
    expect(await findByText('Pilih bintang 1 sampai 5.')).toBeTruthy();
    expect(await findByText('Komentar minimal 3 karakter.')).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
  });

  test('isian valid mengirim ulasan lalu menampilkan konfirmasi', async () => {
    const spy = jest.spyOn(ApiService, 'createReview').mockResolvedValue({ id: 'r1' });
    const { getByTestId, findByTestId } = await render(<WriteReviewScreen route={{ params: { place } }} navigation={nav} />);
    await fireEvent.press(getByTestId('star-5'));
    await fireEvent.changeText(getByTestId('input-komentar'), 'Tempatnya bagus sekali');
    await fireEvent.changeText(getByTestId('input-biaya'), '10000');
    await fireEvent.press(getByTestId('btn-submit-review'));
    expect(await findByTestId('review-done')).toBeTruthy();
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ place: 'p1', rating: 5, komentar: 'Tempatnya bagus sekali', biaya: 10000 }));
  });

  test('ulasan ganda (400 tanpa detail) -> pesan sudah pernah mengulas', async () => {
    jest.spyOn(ApiService, 'createReview').mockRejectedValue(new ApiError('Failed to create record.', { status: 400, code: 'BAD_REQUEST' }));
    const { getByTestId, findByTestId } = await render(<WriteReviewScreen route={{ params: { place } }} navigation={nav} />);
    await fireEvent.press(getByTestId('star-4'));
    await fireEvent.changeText(getByTestId('input-komentar'), 'Lumayan bagus');
    await fireEvent.press(getByTestId('btn-submit-review'));
    expect((await findByTestId('server-error')).props.children).toMatch(/sudah pernah/i);
  });
});

describe('Komponen', () => {
  const place = { id: 'x1', nama: 'Jalan Braga', kategori: 'kuliner', area: 'Braga', biaya_min: 0, biaya_max: 100000, skor_rating: 4.43, jumlah_ulasan: 12, hidden_gem: false };

  test('PlaceCard menampilkan nama, rating, biaya dan memanggil onPress', async () => {
    const onPress = jest.fn();
    const { getByText, getByTestId } = await render(<PlaceCard place={place} onPress={onPress} />);
    expect(getByText('Jalan Braga')).toBeTruthy();
    expect(getByText(/4\.4 \(12\)/)).toBeTruthy();
    expect(getByText('Gratis - Rp 100.000')).toBeTruthy();
    await fireEvent.press(getByTestId('place-x1'));
    expect(onPress).toHaveBeenCalledWith(place);
  });

  test('foto asli memakai kredit yang membuka halaman sumber; tanpa foto tampil ikon kategori', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const withPhoto = { ...place, foto: 'https://example.org/a.jpg', foto_kredit: 'Fotografer, CC BY-SA 4.0, via Wikimedia Commons', foto_sumber: 'https://commons.wikimedia.org/wiki/File:A.jpg' };
    const { getByTestId, getByText } = await render(<PhotoCredit place={withPhoto} />);
    expect(getByText(/Foto: Fotografer, CC BY-SA 4.0/)).toBeTruthy();
    await fireEvent.press(getByTestId('photo-credit'));
    expect(open).toHaveBeenCalledWith('https://commons.wikimedia.org/wiki/File:A.jpg');
    const empty = await render(<PhotoCredit place={{ ...place, foto: '' }} />);
    expect(empty.queryByTestId('photo-credit')).toBeNull();
    const hasImage = (r) => JSON.stringify(r.toJSON()).includes('"type":"Image"');
    expect(hasImage(await render(<PlacePhoto place={{ ...place, foto: '' }} />))).toBe(false);
    expect(hasImage(await render(<PlacePhoto place={withPhoto} />))).toBe(true);
  });

  test('PlaceCard menampilkan badge Hidden Gem', async () => {
    const { getByText } = await render(<PlaceCard place={{ ...place, hidden_gem: true }} />);
    expect(getByText('Hidden Gem')).toBeTruthy();
  });

  test('state loading, error (dengan coba lagi), dan kosong', async () => {
    const retry = jest.fn();
    const a = await render(<LoadingView />);
    expect(a.getByTestId('loading-view')).toBeTruthy();
    const b = await render(<ErrorView message="Server mati" onRetry={retry} />);
    await fireEvent.press(b.getByText('Coba lagi'));
    expect(retry).toHaveBeenCalled();
    expect(b.getByText('Server mati')).toBeTruthy();
    const c = await render(<EmptyView title="Tidak ada hasil" />);
    expect(c.getByTestId('empty-view')).toBeTruthy();
  });
});
