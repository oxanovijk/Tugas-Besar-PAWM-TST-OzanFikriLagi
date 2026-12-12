# JejakNusantara untuk PAWM

Aplikasi Expo SDK 58 untuk menjelajahi destinasi dan cerita budaya. Layar sambutan menawarkan Daftar, Masuk, atau Lanjutkan sebagai tamu. Tab Jelajah membuka katalog dan tab Profil menampilkan akun serta bookmark tersimpan.

## Jalankan di browser

Dari direktori `mobile/`, gunakan Node.js 22.13+.

```shell
npm ci
npm run web
```

Expo Web dan Android menggunakan `https://ozanfikrilagi.stei.fun` secara bawaan. Jika `mobile/.env` memuat alamat lama, hapus penggantian URL atau samakan dengan `.env.example`, lalu mulai ulang Expo.

Untuk mencoba **Rencana Kunjungan** pada destinasi nyata, buka **Gedung Merdeka** setelah katalog budaya terbit. Kartu **Kondisi jalan sekitar** dan **Fasilitas kesehatan** memakai data mitra untuk area Gedung Merdeka. Katalog, login, dan Rencana Kunjungan memakai `EXPO_PUBLIC_API_URL` melalui gateway yang sama. Siapkan rute gateway sesuai [panduan layanan integrasi](../integration-service/README.txt).

Saat pengembangan, layanan integrasi juga bisa diuji langsung. Jalankan Compose integrasi di laptop dan isi `EXPO_PUBLIC_INTEGRATION_URL` di `mobile/.env` dengan `http://127.0.0.1:18085` untuk Expo Web lokal atau `http://10.0.2.2:18085` untuk emulator Android Studio. Mulai ulang Expo setelah mengubah konfigurasi. Build rilis selalu memakai alamat gateway dari `EXPO_PUBLIC_API_URL`.

## Jalankan di emulator Android

Untuk mencoba API lokal, jalankan stack dari akar repo dan isi katalog demo. Buat akun lewat layar Daftar.

```shell
docker compose up -d --build --wait
docker compose exec -T core-service python -m jejaknusantara.seed_demo
docker compose exec -T core-service python -m jejaknusantara.publish_cultural_catalog
docker compose exec -T core-service python -m jejaknusantara.publish_nature_catalog
```

Dari direktori `mobile/`, gunakan Node.js 22.13+ dan Expo Go yang mendukung SDK 58.

```shell
npm ci
npm run android
```

Untuk memakai gateway lokal pada emulator, isi `EXPO_PUBLIC_API_URL=http://10.0.2.2:8080` di `mobile/.env`, lalu mulai ulang Expo.

## Coba alur utama

1. Di Jelajah, cari `langkah bersejarah` agar Gedung Merdeka dan Hotel Savoy Homann muncul melalui judul cerita. Coba filter Jawa Barat atau Budaya.
2. Buka Gedung Merdeka dan cek kedua kartu Rencana Kunjungan. Baca Langkah Bersejarah, lalu buka Hotel Savoy Homann dari daftar destinasi terkait. Jika data demo lokal dipasang, cari `lentera` untuk menguji alur Lembah Ranu dan Padepokan Sora.
3. Dari layar sambutan, coba masuk sebagai tamu. Buka destinasi, pilih Simpan, lalu daftar atau masuk. Setelah kembali ke destinasi, simpan dan periksa bookmark di Profil. Coba buka dan hapus bookmark dari daftar. Keluar lalu masuk lagi untuk memeriksa pemulihan bookmark akun.
4. Coba pencarian tanpa hasil atau hentikan API lokal sementara untuk melihat kondisi kosong, pesan kesalahan, dan aksi coba lagi.

## Sesi akun

Aplikasi memperoleh JWT lewat `POST /api/auth/register` atau `POST /api/auth/login`, memeriksa sesi lewat `GET /api/auth/me`, dan mengakhirinya lewat `POST /api/auth/logout`. Android menyimpan sesi dengan Expo SecureStore. Expo Web menyimpan sesi selama tab browser terbuka. Token terkait alamat backend saat sesi dibuat. Build Android menggunakan HTTPS untuk autentikasi. HTTP hanya diizinkan untuk alamat emulator atau loopback pada mode pengembangan. Bookmark tersimpan pada akun di backend lewat `/api/me/favorites`.

## Tes lokal

```shell
npm run typecheck
npm test
```

[Laporan pengujian](LAPORAN_TESTING.pdf) memuat hasil tes otomatis dan skenario fungsional untuk katalog, autentikasi, dan integrasi.

## Menyiapkan APK dengan EAS

Build dilakukan dari direktori `mobile/` menggunakan akun Expo kelompok. Pada pemasangan pertama, masuk dan kaitkan checkout ke proyek Expo melalui `npx eas-cli@latest login` dan `npx eas-cli@latest init`. Gunakan keystore kelompok yang sama untuk memperbarui APK yang sudah dibagikan.

```shell
npx eas-cli@latest build --platform android --profile preview
```

Profil `preview` menghasilkan APK yang bisa dipasang langsung. Setelah build, simpan sebagai `Aplikasi_Release.apk` dan periksa ikon, splash, login, katalog, dan kedua kartu Rencana Kunjungan pada HP Android lewat hostname HTTPS kelompok.

Foto destinasi nyata berasal dari Wikimedia Commons. Kredit dan lisensi bisa dibuka dari halaman detail destinasi, dan catatan sumber tersedia di [registri foto](src/destinationPhotos.ts). Sungai Oyo di Bejiharjo memakai penanda lokasi sampai foto segmen tersebut tersedia dengan lisensi yang bisa dipakai. Lembah Ranu dan Padepokan Sora memakai ilustrasi buatan ImageGen berlabel destinasi fiktif.
