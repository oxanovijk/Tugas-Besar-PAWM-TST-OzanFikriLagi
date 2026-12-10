JejakNusantara · Layanan Rencana Kunjungan

Pengembangan lokal

Jalankan Compose dari akar repositori pada laptop. Port layanan diikat ke
loopback secara bawaan.

    docker compose -f integration-service/compose.yml up -d --build --wait
    curl -fsS http://127.0.0.1:18085/api/health
    curl -fsS http://127.0.0.1:18085/api/visit-context/gedung-merdeka

Demo lewat hostname Cloudflare

1. Jalankan layanan di laptop atau host fisik terpisah yang bisa dijangkau
   dari STB. Isi JEJAK_INTEGRATION_BIND dengan IP LAN host integrasi sebelum
   menjalankan Compose. Batasi akses port 18085 ke STB melalui firewall.

       Linux:   JEJAK_INTEGRATION_BIND=192.168.1.50 docker compose -f integration-service/compose.yml up -d --build --wait
       Windows: $env:JEJAK_INTEGRATION_BIND = '192.168.1.50'
                docker compose -f integration-service/compose.yml up -d --build --wait

2. Dari STB, uji http://IP-LAN-HOST:18085/api/health dan
   http://IP-LAN-HOST:18085/api/visit-context/gedung-merdeka. Isi .env di STB dengan
   JEJAK_INTEGRATION_UPSTREAM=IP-LAN-HOST:18085 memakai IP yang sebenarnya.
   Terapkan gateway sesuai bagian "Deploy produksi di STB" pada README.md.
   Hostname Cloudflare dan rute core tetap melalui Nginx yang sama.

3. Uji Rencana Kunjungan dari jaringan luar:

       curl -fsS https://ozanfikrilagi.stei.fun/api/visit-context/gedung-merdeka
       curl -fsS 'https://ozanfikrilagi.stei.fun/api/visit-context/gedung-merdeka?section=hazards'
       curl -fsS 'https://ozanfikrilagi.stei.fun/api/visit-context/gedung-merdeka?section=facilities'

   Respons gabungan memuat hazards dan facilities. Setiap retry hanya
   memuat bagian yang dipilih. Cek status ready atau empty pada kedua mitra.
   Respons HTTP 200 dengan status stale atau unavailable berarti data terbaru
   mitra belum tersedia.

4. Terbitkan katalog budaya di STB sesuai README.md. APK memakai
   EXPO_PUBLIC_API_URL=https://ozanfikrilagi.stei.fun.
   Dari HP buka Gedung Merdeka dan cek kedua kartu. Selama demo, STB dan host
   integrasi perlu aktif. VM backup bisa dimatikan.

Kontrak

GET /api/visit-context/gedung-merdeka mengembalikan scope, demo, hazards, dan
facilities dalam JSON. Query section=hazards atau section=facilities
hanya meminta bagian yang dipilih untuk mencoba ulang satu kartu.
Gedung Merdeka memakai demo=false dengan koordinat situs -6.921217,
107.609178 dan radius garis lurus 5 km untuk kedua sumber. Tampilkan
maksimal tiga fasilitas terdekat dari hasil mitra. Lembah Ranu masih
melayani skenario fiktif dengan demo=true. Destinasi lain mengembalikan 404.

Lululala / LintasSiaga
    https://lululala.stei.fun/api/hazards
    Dokumentasi https://lululala.stei.fun/api/docs
    Kontak teknis Kelompok Lululala K01 melalui API Registry.

Jinpachi / SetaraSehat
    https://jinpachi.stei.fun/api/facilities
    Dokumentasi https://jinpachi.stei.fun/api/docs
    Kontak teknis Kelompok Jinpachi K01 melalui API Registry.
    Daftar fasilitas publik mencakup nama, koordinat, layanan, jam
    operasional, dan status kesiapan dari mitra.

Kedua panggilan untuk Gedung Merdeka memakai bbox
107.5638,-6.9662,107.6545,-6.8762, dengan urutan min_lon,min_lat,max_lon,max_lat.
Hasil di luar radius 5 km disaring setelah respons diterima. Lembah Ranu
memakai bbox demo 107.55,-6.97,107.70,-6.85. Cache terpisah per destinasi.
Dokumentasi LintasSiaga menyebut kuota
10 permintaan per detik per IP dengan burst 20 untuk endpoint publiknya.
Kuota Jinpachi masih perlu dikonfirmasi ke kelompok penyedia.

Per bagian, status ready memuat data, empty berarti respons berhasil dengan
daftar kosong, stale berarti data tersimpan, dan unavailable berarti
respons terbaru tidak bisa dipakai serta tidak ada cache yang masih layak.
Setiap mitra punya batas waktu 4 detik dan jeda percobaan 5 detik setelah
gagal. Cache LintasSiaga segar selama 1 menit dan bisa dipakai sebagai
stale sampai berumur 5 menit jika berisi laporan. Cache SetaraSehat segar
selama 15 menit dan bisa dipakai sebagai stale sampai berumur 60 menit
jika berisi fasilitas. Hasil kosong yang sudah kedaluwarsa menghasilkan
status unavailable saat mitra gagal.

Uji

    cd integration-service
    python -m pip install -r requirements.txt
    python -m unittest discover -s tests -v

Untuk log kedua mitra, jalankan di host integrasi:

    docker compose -f integration-service/compose.yml logs visit-context
