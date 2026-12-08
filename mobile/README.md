# JejakNusantara untuk PAWM

Aplikasi Expo SDK 58 untuk menjelajahi destinasi dan cerita budaya. Tab Jelajah dan Akun membuka layar katalog dan login. Detail destinasi dan detail cerita ada di stack navigasi.

## Jalankan di browser

Dari direktori `mobile/`, gunakan Node.js 22.13+.

```shell
npm ci
npm run web
```

Expo Web dan Android menggunakan `https://ozanfikrilagi.stei.fun` secara bawaan. Jika `mobile/.env` memuat alamat lama, hapus penggantian URL atau samakan dengan `.env.example`, lalu mulai ulang Expo.

Untuk mencoba **Rencana Kunjungan**, jalankan layanan integrasi sesuai [README layanan integrasi](../integration-service/README.txt), lalu buka **Lembah Ranu**. Expo Web lokal memakai port 18085. Untuk perangkat fisik atau build rilis, isi `EXPO_PUBLIC_INTEGRATION_URL` dengan origin HTTPS layanan integrasi yang bisa dijangkau perangkat.

## Jalankan di emulator Android

Untuk mencoba API lokal, jalankan stack dari akar repo, isi katalog demo, dan buat akun uji.

```shell
docker compose up -d --build --wait
docker compose exec -T core-service python -m jejaknusantara.seed_demo
docker compose exec core-service python -m jejaknusantara.create_user
```

Dari direktori `mobile/`, gunakan Node.js 22.13+ dan Expo Go yang mendukung SDK 58.

```shell
npm ci
npm run android
```

Untuk memakai gateway lokal pada emulator, isi `EXPO_PUBLIC_API_URL=http://10.0.2.2:8080` di `mobile/.env`, lalu mulai ulang Expo.

## Coba alur utama

1. Di Jelajah, cari `lentera` untuk melihat dua destinasi demo. Coba filter Alam atau Budaya.
2. Buka Lembah Ranu, baca Tradisi Lentera, lalu buka Padepokan Sora dari daftar destinasi terkait.
3. Di Akun, coba form kosong, kata sandi yang keliru, dan akun uji yang Anda buat. Login berhasil menampilkan profil. Tutup lalu buka aplikasi untuk memeriksa pemulihan sesi. Ketuk Keluar untuk menghapus sesi di perangkat dan meminta server mencabut token.
4. Coba pencarian tanpa hasil atau hentikan API lokal sementara untuk melihat kondisi kosong, pesan kesalahan, dan aksi coba lagi.

## Sesi akun

Aplikasi mengirim login ke `POST /api/auth/login`, memeriksa token lewat `GET /api/auth/me`, dan mengakhiri sesi lewat `POST /api/auth/logout`. Android menyimpan sesi dengan Expo SecureStore. Expo Web menyimpan sesi selama tab browser terbuka. Token terkait alamat backend saat login. Build Android menggunakan HTTPS untuk autentikasi. HTTP hanya diizinkan untuk alamat emulator atau loopback pada mode pengembangan.

## Tes lokal

```shell
npm run typecheck
npm test
```

Data demo fiktif disediakan oleh backend. Foto ilustrasi lanskap Jawa dibuat dengan ImageGen dan dipakai sebagai pembuka katalog. Integrasi mitra dan APK release dijadwalkan setelah API publik serta kontrak mitra tersedia.
