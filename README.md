# JejakBandung (Aplikasi Mobile)

Aplikasi React Native (Expo) untuk wisatawan Kota Bandung: cari aktivitas dan oleh-oleh, baca ulasan terstruktur, check-in GPS, dan tulis ulasan terverifikasi. Bagian PWAM (II3140) dari Tugas Besar TST × PWAM, kelompok `jejakbandung`.

Tim: Indanna Halwah Raqiqah Masyhur (18224014), Rafeyfa Dea Putri Ramadhani (18224044).
Backend: repositori `jejakbandung` (microservice di STB, `https://jejakbandung.stei.site/api`).

## Fitur

| Layar | Isi |
|---|---|
| Login, Daftar | Form dengan validasi, pesan galat dari server |
| Beranda | Tiga daftar: Terpopuler (paling banyak diulas, lalu skor), Cocok Untukmu (dari minat), Hidden Gem; tarik untuk memuat ulang |
| Cari | Aktivitas Seru atau Oleh-oleh, pencarian teks bebas, filter budget, durasi, ramah anak/lansia/turis, transportasi umum, kategori, daya tahan |
| Detail Tempat | Foto asli dengan kredit pembuat dan lisensi (Wikimedia Commons; tempat tanpa foto menampilkan ikon kategori), info biaya, durasi, jam buka, akses, ulasan terstruktur dengan badge Terverifikasi, check-in GPS, buka di Google Maps; halte Metro Jabar Trans terdekat dan bus berikutnya (TransitKu); titik cerita sejarah di sekitar (LokaCerita) |
| Tulis Ulasan | Form bintang, komentar, cocok untuk, biaya, tips (validasi) |
| Rencana | Itinerary otomatis 1–3 hari dari budget, minat, titik awal (pusat kota atau GPS), kebutuhan rombongan (ramah anak/lansia), jumlah orang, dan catatan; memperhatikan jam buka; waktu tempuh OSRM, cerita LokaCerita, halte TransitKu, rute Google Maps; hapus tempat lalu rencana disusun ulang; simpan di HP; bagikan teks + tautan rute Google Maps per hari |
| Profil | Atur minat, riwayat check-in, keluar |

Navigasi: stack (Login/Daftar, Detail, Tulis Ulasan) + bottom tab (Beranda, Cari, Rencana, Profil). Sesi disimpan di SecureStore dan diperpanjang otomatis saat aplikasi dibuka.

Kondisi yang ditangani: memuat, galat dengan tombol "Coba lagi", data kosong, server tidak terjangkau (pesan jelas, data cache terakhir tetap ditampilkan dengan banner), batas pemanggilan (429), token kedaluwarsa (otomatis keluar).

## ApiService.js

`src/services/ApiService.js` adalah satu-satunya pintu ke API: menyisipkan token Bearer, timeout 10 detik, memetakan galat ke pesan Indonesia (`NETWORK`, `TIMEOUT`, `UNAUTHORIZED`, `RATE_LIMIT`, `SERVER`, `BAD_REQUEST`), dan menyimpan cache GET 10 menit sebagai cadangan.

URL API dibaca dari `EXPO_PUBLIC_API_URL` (lihat `.env.example`); bawaan `https://jejakbandung.stei.site/api`.

## Integrasi API kelompok lain (Tugas 3)

`src/services/PartnerService.js` memanggil layanan di luar JejakBandung. Setiap panggilan memakai timeout 6 detik, header `X-API-Key`, dan rantai cadangan: data langsung → data tersimpan (30 menit) → data contoh berlabel. Key ditolak (401/403) selalu tampil sebagai galat, tidak disamarkan dengan data contoh.

| Layanan | Endpoint | Dipakai di |
|---|---|---|
| LokaCerita (kelompok lain) | `GET /locations?city=bandung` | Detail Tempat (titik cerita dalam 1 km), Rencana (badge cerita dalam 300 m) |
| TransitKu (kelompok lain) | `GET /stops/nearby`, `GET /stops/{id}/arrivals`, `GET /corridors` | Detail Tempat (halte dalam 800 m, perkiraan tiba, kepadatan, tarif), Rencana (halte terdekat tiap tempat) |
| OSRM (API publik) | `GET /table/v1/driving/...` | Rencana (matriks waktu tempuh); bila gagal memakai perkiraan jarak garis lurus |

Kategori tempat (`src/utils/labels.js`) mengikuti backend: sejarah, alam & taman kota, seni & budaya, hiburan, kuliner & kafe untuk aktivitas; makanan dan fesyen untuk oleh-oleh. Satu tempat = satu kategori, yaitu alasan utama orang datang. Kerajinan disembunyikan dari filter sampai ada tempatnya di katalog.

Itinerary disusun `src/utils/itinerary.js` (algoritma greedy, tanpa AI): hanya dari katalog JejakBandung, nilai tempat = skor ulasan + kecocokan minat + bonus hidden gem − waktu tempuh, dibatasi budget, 8 jam per hari (mulai 09.00), dan jam buka tempat. Hari terakhir ditutup oleh-oleh: tempat berikutnya hanya dipilih bila setelahnya masih ada toko oleh-oleh yang terjangkau dan buka.

Jam buka dibaca dari teks `jam_buka` di katalog (`src/utils/hours.js`), tanpa menambah data. Rentang jam yang tertulis ("08.00-16.00") dipakai apa adanya; kata waktu ("Pagi-sore", "Siang-malam") ditafsirkan sebagai perkiraan (pagi 08.00, siang 10.00, sore 15.00–18.00, malam sampai 21.00), dan teks yang tidak terbaca tidak membatasi. Kunjungan harus selesai sebelum tutup; bila tiba sebelum buka, waktu menunggu dihitung seperti waktu tempuh. Hari tutup ("Senin tutup") belum dipakai karena rencana belum punya tanggal. Biaya yang ditampilkan adalah perkiraan minimum (harga tiket atau belanja terendah), belum termasuk transport, makan, dan parkir.

Pilihan ramah anak/lansia menyaring kandidat memakai field `ramah_anak`/`ramah_lansia` dari katalog. Tempat yang dihapus pengguna dikeluarkan dari daftar kandidat sebelum algoritma dipanggil, jadi algoritmanya sama dan slot kosong terisi kandidat terbaik berikutnya. Budget tetap per orang; jumlah orang hanya mengalikan total biaya. Catatan disimpan dan ikut dibagikan, tidak diolah otomatis. Rencana terakhir disimpan di HP (`src/utils/planShare.js`, SecureStore) dan bisa dibuka tanpa internet.

Key mitra diisi di `.env` lokal (`EXPO_PUBLIC_LOKACERITA_KEY`, `EXPO_PUBLIC_TRANSITKU_KEY`) dan untuk APK lewat variabel EAS, tidak pernah di-commit.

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
eas env:create --environment preview --name EXPO_PUBLIC_LOKACERITA_KEY --value <key-dari-LokaCerita> --visibility sensitive
eas env:create --environment preview --name EXPO_PUBLIC_TRANSITKU_KEY --value <key-dari-TransitKu> --visibility sensitive
eas build -p android --profile release     # menghasilkan .apk (profil di eas.json memakai URL https)
```

Ganti nama berkas hasil unduhan menjadi `Aplikasi_Release.apk`. Ikon dan splash orisinal ada di `assets/`.

## Pengujian

```bash
npm test          # 102 uji Jest
npx expo export --platform android   # memastikan bundle terkompilasi
```

| Berkas uji | Cakupan |
|---|---|
| `validators.test.js` | validasi login, daftar, ulasan |
| `filters.test.js` | penyusunan filter PocketBase (aman dari injeksi tanda kutip) |
| `format.test.js` | format rupiah, durasi, rating, tautan peta |
| `ApiService.test.js` | token, query, pemetaan galat, 401 logout, 429/5xx, network, timeout, cache cadangan |
| `screens.test.js` | Login (validasi, sukses, gagal, server mati), Tulis Ulasan, PlaceCard, kredit foto dan ikon kategori, state view |
| `itinerary.test.js` | jarak dan batas Bandung, itinerary: tanpa duplikat, batas 8 jam, budget, minat, jarak, oleh-oleh, deterministik, tautan rute |
| `hours.test.js` | pembacaan teks jam buka, tempat tutup dilewati, menunggu buka, oleh-oleh penutup harus buka dan tetap terjangkau |
| `PartnerService.test.js` | LokaCerita, TransitKu, OSRM: header key, data langsung, cache, data contoh, 401, 404, 429, timeout |
| `labels.test.js` | label kategori baru, kode lama tetap terbaca, pilihan filter tanpa duplikat |
| `integration.test.js` | seksi mitra di Detail Tempat dan layar Rencana (normal, mitra mati semua, katalog gagal, hapus tempat dan kembalikan, ramah anak dan keterangan biaya, jumlah orang dan catatan ikut dibagikan, simpan lalu buka lagi, hapus rencana tersimpan) |
| `planShare.test.js` | jumlah orang, biaya rombongan, catatan, kebutuhan rombongan, teks bagikan dengan tautan Google Maps dan keterangan biaya, simpan dan baca SecureStore, data tersimpan rusak |

### Tabel uji fungsional

| ID | Skenario | Hasil yang diharapkan | Metode | Status |
|---|---|---|---|---|
| F-01 | Login dengan isian kosong | Muncul galat "Email wajib diisi." dan "Password wajib diisi." | Jest | Lulus |
| F-02 | Login akun demo | Masuk dan Beranda tampil | Manual + API | Perlu uji di perangkat |
| F-03 | Login password salah | Pesan "Email atau password salah." | Jest | Lulus |
| F-04 | Server tidak terjangkau saat login | Pesan koneksi, aplikasi tidak crash | Jest | Lulus |
| F-05 | Daftar dengan password < 8 karakter | Galat validasi di kolom password | Jest | Lulus |
| F-06 | Beranda: Terpopuler, Cocok Untukmu, Hidden Gem | Daftar sesuai API (urut jumlah ulasan lalu skor, filter minat, ulasan < 10) | Manual + API | Perlu uji di perangkat |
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
