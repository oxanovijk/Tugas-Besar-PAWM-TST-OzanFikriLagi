JejakNusantara · Layanan Rencana Kunjungan

Menjalankan layanan

Jalankan Compose dari akar repositori pada laptop atau host integrasi di
luar STB. Untuk uji langsung di laptop:

    docker compose -f integration-service/compose.yml up -d --build --wait
    curl -fsS http://127.0.0.1:18085/api/health
    curl -fsS http://127.0.0.1:18085/api/visit-context/lembah-ranu

Demo lewat hostname Cloudflare

1. Pilih host fisik yang bisa dijangkau dari STB. Isi JEJAK_INTEGRATION_BIND
   dengan IP LAN host integrasi dan jalankan Compose seperti di atas.
   Pertahankan port 18085 atau isi JEJAK_INTEGRATION_PORT jika portnya berbeda.
   Batasi akses port ke STB melalui firewall host. Contoh pengaturan bind:

       Linux:   JEJAK_INTEGRATION_BIND=192.168.1.50 docker compose -f integration-service/compose.yml up -d --build --wait
       Windows: $env:JEJAK_INTEGRATION_BIND = '192.168.1.50'
                docker compose -f integration-service/compose.yml up -d --build --wait

2. Dari STB, cek http://IP-LAN-HOST:18085/api/health. Isi .env repo pada STB
   dengan JEJAK_INTEGRATION_UPSTREAM=IP-LAN-HOST:18085 memakai alamat asli
   tanpa skema atau path. Jalankan dari akar repo di STB:

       docker compose run --rm --no-deps gateway nginx -t
       docker compose --profile tunnel up -d --force-recreate gateway
       docker compose --profile tunnel up -d tunnel

   Hostname Cloudflare tetap menunjuk ke gateway yang sama. Jika alamat
   integrasi belum diisi, rute Rencana Kunjungan merespons 503. Katalog
   dan login tetap dilayani oleh core.

3. Dari jaringan luar, cek respons core dan kedua bagian integrasi:

       curl -fsS https://ozanfikrilagi.stei.fun/api/destinations
       curl -fsS https://ozanfikrilagi.stei.fun/api/visit-context/lembah-ranu
       curl -fsS 'https://ozanfikrilagi.stei.fun/api/visit-context/lembah-ranu?section=facilities'
       curl -fsS 'https://ozanfikrilagi.stei.fun/api/visit-context/lembah-ranu?section=hazards'

   Respons tanpa section harus memuat hazards dan facilities. Respons
   dengan section hanya memuat data mitra yang diminta. Pastikan status
   kedua mitra ready atau empty pada uji koneksi. Status stale memakai
   cache, sedangkan unavailable menandakan data mitra belum tersedia
   meskipun gateway mengembalikan HTTP 200.

4. Pakai EXPO_PUBLIC_API_URL=https://ozanfikrilagi.stei.fun pada Expo dan
   build APK. Build rilis memakai alamat itu untuk kedua layanan.
   Di HP, buka Lembah Ranu dan cek kedua kartu. Selama demo, STB dan host
   integrasi perlu aktif. VM backup bisa dimatikan.

Kontrak

GET /api/visit-context/lembah-ranu mengembalikan scope, demo, hazards, dan
facilities dalam JSON. Query section=hazards atau section=facilities
hanya meminta bagian yang dipilih untuk mencoba ulang satu kartu.
Destinasi yang belum dipetakan mengembalikan 404. Lembah Ranu adalah skenario
demo Kota Bandung. Jarak fasilitas dihitung sebagai garis lurus dari titik
demo Bandung, dengan maksimal tiga fasilitas terdekat dalam area demo.

Lululala / LintasSiaga
    https://lululala.stei.fun/api/hazards
    Dokumentasi https://lululala.stei.fun/api/docs
    Kontak teknis Kelompok Lululala K01 melalui API Registry.

Jinpachi / SetaraSehat
    https://jinpachi.stei.fun/api/facilities
    Dokumentasi https://jinpachi.stei.fun/api/docs
    Daftar fasilitas publik mencakup nama, koordinat, layanan, jam
    operasional, dan status kesiapan dari mitra.

Kedua panggilan memakai bbox 107.55,-6.97,107.70,-6.85, dengan urutan
min_lon,min_lat,max_lon,max_lat. Dokumentasi LintasSiaga menyebut kuota
10 permintaan per detik per IP dengan burst 20 untuk endpoint publiknya.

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

Untuk memeriksa panggilan dan status kedua mitra:

    docker compose -f integration-service/compose.yml logs visit-context
