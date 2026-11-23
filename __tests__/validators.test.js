import { hasErrors, validateLogin, validateRegister, validateReview } from '../src/utils/validators';

describe('validateLogin', () => {
  test('kosong -> galat email dan password', () => {
    const e = validateLogin({ email: '', password: '' });
    expect(e.email).toBeDefined();
    expect(e.password).toBeDefined();
  });
  test('format email salah', () => {
    expect(validateLogin({ email: 'abc', password: 'x' }).email).toMatch(/tidak valid/i);
  });
  test('valid', () => {
    expect(hasErrors(validateLogin({ email: 'a@b.co', password: 'x' }))).toBe(false);
  });
});

describe('validateRegister', () => {
  test('password pendek dan konfirmasi berbeda', () => {
    const e = validateRegister({ name: 'Al', email: 'a@b.co', password: '123', confirm: '124' });
    expect(e.password).toBeDefined();
    expect(e.confirm).toBeDefined();
  });
  test('valid', () => {
    expect(hasErrors(validateRegister({ name: 'Qiqa', email: 'q@b.co', password: 'abcdefgh', confirm: 'abcdefgh' }))).toBe(false);
  });
});

describe('validateReview', () => {
  test('rating wajib 1-5', () => {
    expect(validateReview({ rating: 0, komentar: 'bagus' }).rating).toBeDefined();
    expect(validateReview({ rating: 6, komentar: 'bagus' }).rating).toBeDefined();
  });
  test('komentar minimal 3 karakter', () => {
    expect(validateReview({ rating: 5, komentar: 'ok' }).komentar).toBeDefined();
  });
  test('biaya harus angka >= 0', () => {
    expect(validateReview({ rating: 5, komentar: 'bagus', biaya: 'abc' }).biaya).toBeDefined();
    expect(validateReview({ rating: 5, komentar: 'bagus', biaya: '-5' }).biaya).toBeDefined();
    expect(hasErrors(validateReview({ rating: 5, komentar: 'bagus', biaya: '25.000' }))).toBe(false);
  });
  test('tips maksimal 500 karakter', () => {
    expect(validateReview({ rating: 5, komentar: 'bagus', tips: 'x'.repeat(501) }).tips).toBeDefined();
  });
});
