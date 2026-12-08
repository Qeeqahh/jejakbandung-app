# JejakBandung: Arah Desain

## 1. Audit UI sebelumnya

| Masalah | Contoh di kode lama | Dampak |
|---|---|---|
| Satu warna untuk semua aksi | Terakota `#B5472C` dipakai di tombol, chip aktif, tautan, dan judul | Tidak ada yang terlihat paling penting |
| Chip dipakai untuk semua hal | Tab Beranda, tipe Cari, 15 filter, minat, dan "cocok untuk" semuanya chip pil yang sama | Navigasi, filter, dan input terlihat sama |
| Filter Cari berupa satu baris geser berisi ±15 chip campur aduk | `SearchScreen` | Kategori, budget, dan durasi tidak dikelompokkan, dan filter aktif tidak terlihat |
| Tiga tombol lebar penuh bertumpuk di Detail | Maps (outline), Check-in (primer), Tulis ulasan (primer) | Ada dua aksi primer yang saling bersaing |
| Semua isi dibungkus kartu | Tempat, info, ulasan, dan riwayat check-in | Terasa seperti template UI kit |
| Inset atas hardcode `paddingTop: 56` | Beranda, Cari, Profil | Terpotong atau terlalu renggang di perangkat berponi |
| Slug mentah tampil | `kafe-foto`, `workshop-budaya` di Detail, Cari, Profil | Terasa belum selesai |
| Ukuran huruf acak dan bobot 800 di mana-mana | 11.5 / 12.5 / 13.5 / 17 / 24 / 26 / 32 | Hierarki datar dan berteriak |
| Ungu `#6C4AB6` untuk badge Hidden Gem | Di luar palet | Warna asing |
| Bintang dari karakter `★` | `RatingStars` | Tampilannya berbeda di tiap platform |
| Header bawaan native stack | "Detail Tempat" | Tidak menyatu dengan layar lain |
| URL server tampil seperti konten | Profil | Info debug bersaing dengan konten pengguna |

Semua fungsi tetap dipertahankan: login dan daftar beserta validasi, tiga daftar Beranda dengan tarik-untuk-muat-ulang, semua filter Cari dan debounce, detail beserta check-in GPS, Google Maps, ulasan, form ulasan beserta deteksi ulasan ganda, minat, riwayat check-in, keluar, banner cache, serta state memuat, galat, dan kosong.

## 2. Konsep: "Buku panduan kota"

JejakBandung adalah panduan, bukan dasbor. Acuannya buku panduan kota cetak: judul serif yang tenang, kertas hangat, informasi faktual yang tersusun rapi, dan foto yang diberi ruang. Kegunaannya dibuat lugas ala Linear: satu aksi utama per layar, satu warna aksen, dan garis rambut, bukan kotak.

## 3. Warna

| Token | Hex | Peran |
|---|---|---|
| `paper` | `#F5F2EC` | Latar aplikasi (kertas hangat, tidak putih menyilaukan) |
| `surface` | `#FFFFFF` | Input, sheet, tab bar |
| `ink` | `#1B1A17` | Teks utama, kontrol terpilih |
| `ink2` | `#57534B` | Teks sekunder |
| `ink3` | `#8A857B` | Teks tersier, placeholder, ikon nonaktif |
| `line` | `#E3DED4` | Garis rambut, border input |
| `brand` | `#1F4A38` | Hijau kebun teh. **Hanya** untuk aksi primer, status aktif, dan terverifikasi |
| `brandSoft` | `#E4ECE6` | Latar lembut status terverifikasi atau berhasil |
| `star` | `#C98A1B` | Hanya untuk bintang rating |
| `danger` | `#B3261E` | Galat |
| `warnBg` / `warnInk` | `#F7EBD3` / `#6E4A0E` | Banner data tersimpan |

Hijau dipakai sedikit agar tetap bermakna. Kontrol terpilih (tab, filter) memakai `ink`, bukan `brand`, sehingga hijau berarti "lakukan" dan hitam berarti "terpilih". Semua pasangan teks lolos kontras AA di atas `paper`.

## 4. Tipografi

Tanpa dependensi font baru. Judul memakai serif sistem (Georgia di iOS dan web, Noto Serif `serif` di Android), sedangkan isi memakai sans sistem.

| Varian | Ukuran / tinggi baris | Bobot | Pakai |
|---|---|---|---|
| `display` | 34 / 40, serif | 400 | Merek di Login |
| `title` | 28 / 34, serif | 400 | Judul layar, nama tempat |
| `heading` | 20 / 26, serif | 400 | Judul seksi |
| `subhead` | 16 / 22 | 600 | Nama di daftar, label tombol |
| `body` | 15 / 22 | 400 | Teks isi |
| `small` | 13 / 18 | 400 | Meta, bantuan |
| `label` | 11 / 14, kapital, spasi 0.8 | 600 | Eyebrow dan label fakta |

## 5. Ruang dan bentuk

- Grid 4 pt: 4, 8, 12, 16, 20, 24, 32, 40, 48. Gutter layar 20.
- Radius: 8 untuk tombol, input, dan tag; 12 untuk foto. Tidak ada pil kecuali avatar dan bintang.
- Bayangan: tidak ada, kecuali bottom sheet. Pemisah memakai garis rambut `line`.
- Inset atas dan bawah selalu dari `useSafeAreaInsets`.

## 6. Komponen

- **Text (`T`)**: semua teks lewat varian di atas.
- **Button**: `primary` (hijau), `secondary` (putih bergaris), `ghost` (teks saja). Tinggi 52, radius 8, mendukung ikon.
- **Field**: label di atas, kotak putih bergaris, border berubah `ink` saat fokus. Mendukung prefiks (Rp) dan ikon.
- **Tag** (pengganti Chip): radius 8, tinggi 36. Bila terpilih, latar `ink` dan teks putih. Dipakai untuk pilihan, bukan navigasi.
- **Tabs**: tab bergaris bawah untuk navigasi dalam layar (Beranda, tipe Cari).
- **PlaceCard**: dua bentuk. `feature` adalah foto besar berjudul serif, untuk item teratas Beranda. `row` adalah thumbnail 84 px dengan teks dan garis rambut, untuk daftar yang mudah dipindai.
- **Sheet**: bottom sheet `Modal` untuk filter Cari.
- **ScreenHeader**: judul besar dengan eyebrow dan inset aman.
- **StateViews**: ikon garis, judul serif, pesan, dan aksi.

## 7. Per layar

- **Login dan Daftar**: tipografi sebagai identitas. Koordinat Bandung (6.91° LS, 107.61° BT) menjadi eyebrow, karena "jejak" berarti titik di peta. Satu tombol primer.
- **Beranda**: sapaan serif, tab bergaris, satu kalimat yang menjelaskan isi tiap daftar, lalu satu item feature disusul baris.
- **Cari**: kolom cari di atas, tipe sebagai tab, kategori sebagai satu baris tag cepat, filter lain di sheet bergrup dengan penghitung. Filter aktif tampil dan bisa dihapus, jumlah hasil juga tampil.
- **Detail**: foto penuh dengan tombol kembali melayang, fakta dalam grid dua kolom tanpa kartu, aksesibilitas berupa daftar centang, dan Maps sebagai baris tautan. Bilah aksi bawah tetap: *Tulis ulasan* (sekunder) dan *Check-in* (primer). Ulasan dipisah garis rambut, bukan kartu.
- **Tulis ulasan**: modal dengan tombol tutup, bintang besar dengan arti kata ("Bagus"), prefiks Rp, penghitung karakter. Layar selesai yang tenang.
- **Profil**: monogram, minat dalam grid tag, tombol simpan aktif hanya bila ada perubahan, riwayat check-in sebagai daftar, keluar sebagai baris destruktif. Info server dipindah ke catatan kaki kecil.

## 8. Revisi putaran kedua (kritik diri)

| Kelemahan | Perbaikan |
|---|---|
| Label kapital kecil dipakai di mana-mana (tanggal, kategori, jumlah hasil): ciri desain "editorial" buatan AI | Kapital kecil hanya untuk label fakta, grup filter, dan koordinat. Kategori dan jumlah hasil memakai kalimat biasa |
| Serif dipakai juga untuk judul seksi, sheet, dan state kosong, sehingga nama tempat tidak menonjol | `heading` kini sans 17/600. Serif hanya untuk nama tempat, judul layar, merek, dan monogram |
| Sapaan "Halo, Nama" dan tanggal: pola dasbor generik | Kop terbitan: merek "JejakBandung" di kiri, tanggal di kanan |
| Terpopuler adalah peringkat, tapi urutannya tidak terlihat | Angka peringkat serif di tiap baris, "Nomor 1" di item utama |
| Baris tempat: kategori di atas nama | Nama dulu, lalu kategori · area, lalu rating · biaya |
| Tab "Hidden Gem" terpotong di layar 375 px | Label tab diringkas; kalimat penjelas tetap menyebut nama lengkap |
| Tag bergaris putih di atas kertas: terlalu banyak kotak | Tag tonal tanpa garis (`sunken`), tinta saat terpilih |
| Cari: empat lapis kontrol sebelum hasil | Filter aktif digabung ke baris kategori, sehingga tinggal tiga lapis |
| Detail: tombol kembali menimpa teks saat digulir | Bilah atas berisi nama tempat muncul perlahan setelah foto lewat |
| Detail: garis rambut di fakta, Maps, dan tiap baris centang, plus "Ya/Tidak" yang mengulang ✓/✗ | Maps jadi tautan aksi, daftar centang tanpa garis, teks ganda dihapus (tetap ada label aksesibilitas) |
| Login: separuh bawah kosong | Merek di atas, form di zona jempol |
| State kosong dan galat: ikon dalam lingkaran bergaris (pola template) | Ikon garis polos |

## Branding aplikasi (ikon dan splash screen)

Ikon dan splash screen disamakan dengan tema baru; sebelumnya masih memakai terakota `#B5472C` dari UI lama.

| Aset | Warna | Berkas |
|---|---|---|
| Ikon aplikasi dan adaptive icon Android | pin krem `#F5F2EC` di atas hijau `#1F4A38` | `assets/icon.png`, `assets/android-icon-*.png` |
| Splash screen | pin hijau `#1F4A38` di atas krem `#F5F2EC` | `assets/splash-icon.png`, `app.json` |

Latar splash sama dengan `colors.paper`, jadi peralihan dari splash ke layar pertama tidak berkedip. Splash ditahan sampai sesi login selesai dipulihkan (`App.js`, `RootNavigator.js`) dan hanya tampil di build APK, tidak di Expo Go.
