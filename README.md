# JejakBandung (Aplikasi Mobile)

Aplikasi React Native (Expo) untuk wisatawan Kota Bandung: cari aktivitas dan oleh-oleh, baca ulasan terstruktur, check-in GPS, dan tulis ulasan terverifikasi. Bagian PWAM (II3140) dari Tugas Besar TST × PWAM, kelompok `jejakbandung`.

Tim: Indanna Halwah Raqiqah Masyhur (18224014), Rafeyfa Dea Putri Ramadhani (18224044).
Backend: repositori `jejakbandung` (microservice di STB, `https://jejakbandung.stei.site/api`).

## Fitur

| Layar | Isi |
|---|---|
| Login, Daftar | Form dengan validasi, pesan galat dari server |
| Beranda | Tiga daftar: Terpopuler, Cocok Untukmu (dari minat), Hidden Gem; tarik untuk memuat ulang |
| Cari | Aktivitas Seru atau Oleh-oleh, pencarian teks bebas, filter budget, durasi, ramah anak/lansia/turis, transportasi umum, kategori, daya tahan |
| Detail Tempat | Info biaya, durasi, akses, ulasan terstruktur dengan badge Terverifikasi, check-in GPS, buka di Google Maps |
| Tulis Ulasan | Form bintang, komentar, cocok untuk, biaya, tips (validasi) |
| Profil | Atur minat, riwayat check-in, keluar |

Navigasi: stack (Login/Daftar, Detail, Tulis Ulasan) + bottom tab (Beranda, Cari, Profil). Sesi disimpan di SecureStore dan diperpanjang otomatis saat aplikasi dibuka.

Kondisi yang ditangani: memuat, galat dengan tombol "Coba lagi", data kosong, server tidak terjangkau (pesan jelas, data cache terakhir tetap ditampilkan dengan banner), batas pemanggilan (429), token kedaluwarsa (otomatis keluar).

## ApiService.js

`src/services/ApiService.js` adalah satu-satunya pintu ke API: menyisipkan token Bearer, timeout 10 detik, memetakan galat ke pesan Indonesia (`NETWORK`, `TIMEOUT`, `UNAUTHORIZED`, `RATE_LIMIT`, `SERVER`, `BAD_REQUEST`), dan menyimpan cache GET 10 menit sebagai cadangan. Tahap berikutnya (Tugas 3) menambahkan pemanggilan API minimal 2 kelompok lain di berkas yang sama atau lewat layanan integrasi.

URL API dibaca dari `EXPO_PUBLIC_API_URL` (lihat `.env.example`); bawaan `https://jejakbandung.stei.site/api`.

## Menjalankan

Prasyarat: Node 20+, aplikasi Expo Go di HP (atau emulator Android).

```bash
npm install
cp .env.example .env          # sesuaikan EXPO_PUBLIC_API_URL
npx expo start                # pindai QR dengan Expo Go
```

Akun demo (data uji): `demo@jejakbandung.id` / `Demo12345`.

Uji lewat LAN STB sebelum tunnel aktif: isi `EXPO_PUBLIC_API_URL=http://192.168.1.103:8080/api` (HP dan STB satu WiFi). Build release wajib `https`.

Check-in memerlukan izin lokasi dan posisi dalam radius 200 m dari titik tempat (hanya Kota Bandung). Untuk demo di luar lokasi, gunakan emulator dengan lokasi palsu atau uji endpoint check-in lewat Postman backend.

## Build APK release (EAS)

```bash
npm install -g eas-cli
eas login
eas build -p android --profile release     # menghasilkan .apk (profil di eas.json memakai URL https)
```

Ganti nama berkas hasil unduhan menjadi `Aplikasi_Release.apk`. Ikon dan splash orisinal ada di `assets/`.

## Pengujian

```bash
npm test          # 43 uji Jest
npx expo export --platform android   # memastikan bundle terkompilasi
```

| Berkas uji | Cakupan |
|---|---|
| `validators.test.js` | validasi login, daftar, ulasan |
| `filters.test.js` | penyusunan filter PocketBase (aman dari injeksi tanda kutip) |
| `format.test.js` | format rupiah, durasi, rating, tautan peta |
| `ApiService.test.js` | token, query, pemetaan galat, 401 logout, 429/5xx, network, timeout, cache cadangan |
| `screens.test.js` | Login (validasi, sukses, gagal, server mati), Tulis Ulasan, PlaceCard, state view |

### Tabel uji fungsional

| ID | Skenario | Hasil yang diharapkan | Metode | Status |
|---|---|---|---|---|
| F-01 | Login dengan isian kosong | Muncul galat "Email wajib diisi." dan "Password wajib diisi." | Jest | Lulus |
| F-02 | Login akun demo | Masuk dan Beranda tampil | Manual + API | Perlu uji di perangkat |
| F-03 | Login password salah | Pesan "Email atau password salah." | Jest | Lulus |
| F-04 | Server tidak terjangkau saat login | Pesan koneksi, aplikasi tidak crash | Jest | Lulus |
| F-05 | Daftar dengan password < 8 karakter | Galat validasi di kolom password | Jest | Lulus |
| F-06 | Beranda: Terpopuler, Cocok Untukmu, Hidden Gem | Daftar sesuai API (urut skor, filter minat, ulasan < 10) | Manual + API | Perlu uji di perangkat |
| F-07 | Cari: filter aktivitas ramah anak + budget | Hanya tempat sesuai filter | Jest (filter) + API | Lulus (filter); perangkat belum |
| F-08 | Tulis ulasan tanpa rating | Galat "Pilih bintang 1 sampai 5." | Jest | Lulus |
| F-09 | Tulis ulasan valid | Ulasan terkirim dan konfirmasi tampil | Jest | Lulus |
| F-10 | Ulasan ganda pada tempat yang sama | Pesan "sudah pernah menulis ulasan" | Jest | Lulus |
| F-11 | Check-in di dalam radius 200 m | Berhasil, ulasan berikutnya Terverifikasi | Manual (GPS) | Perlu uji di perangkat |
| F-12 | Check-in jauh dari tempat / di luar Bandung | Pesan galat dari server | API (backend smoke test) | Lulus (API) |
| F-13 | Server mati setelah data pernah dimuat | Data cache tampil dengan banner | Jest | Lulus |
| F-14 | Token kedaluwarsa (401) | Otomatis keluar ke layar Login | Jest (handler) | Lulus |
| F-15 | Uji integrasi API: login, tempat, ulasan, check-in via gateway | 28 skenario lulus | `tests/smoke.mjs` di repo backend | Lulus |

Kolom "Perlu uji di perangkat" diisi setelah pengujian manual di HP.
