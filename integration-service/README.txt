JejakNusantara · Layanan Rencana Kunjungan

Pengembangan lokal

Jalankan Compose dari akar repositori pada laptop. Port layanan diikat ke
loopback secara bawaan.

    docker compose -f integration-service/compose.yml up -d --build --wait
    curl -fsS http://127.0.0.1:18085/api/health
    curl -fsS http://127.0.0.1:18085/api/visit-context/lembah-ranu

Produksi di STB lewat Cloudflare

Ikuti bagian "Deploy produksi di STB" pada README.md di akar repo. Gunakan
docker-compose.yml bersama docker-compose.stb.yml. Nginx menjangkau layanan
melalui visit-context:8080 pada jaringan Docker internal. Layanan ini tidak
menerbitkan port ke host. VM backup dan laptop bisa dimatikan.

Pakai EXPO_PUBLIC_API_URL=https://ozanfikrilagi.stei.fun pada Expo dan build
APK. Di HP, buka Lembah Ranu dan cek kedua kartu. Respons HTTP 200 dengan
status stale atau unavailable berarti laporan terbaru mitra belum tersedia.

Untuk menguji integrasi pada host terpisah, jalankan Compose integrasi dengan
JEJAK_INTEGRATION_BIND berisi IP LAN host tersebut. Batasi akses port 18085
ke STB melalui firewall. Stack gateway dasar dapat meneruskan permintaan
ke host itu melalui JEJAK_INTEGRATION_UPSTREAM=IP-LAN-HOST:18085.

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

Untuk memeriksa panggilan dan status kedua mitra di STB:

    docker compose -f docker-compose.yml -f docker-compose.stb.yml logs visit-context

Untuk log saat pengembangan lokal:

    docker compose -f integration-service/compose.yml logs visit-context
