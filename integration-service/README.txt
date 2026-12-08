JejakNusantara · Layanan Rencana Kunjungan

Menjalankan layanan

Jalankan Compose pada laptop atau VM di luar STB, dari akar repositori.

    docker compose -f integration-service/compose.yml up -d --build --wait
    curl -fsS http://127.0.0.1:18085/api/health
    curl -fsS http://127.0.0.1:18085/api/visit-context/lembah-ranu

Jalankan Expo dari mobile/ menggunakan npm run android, atau npm run web
jika checkout sudah mendukung Expo Web. Untuk katalog STB, pastikan
EXPO_PUBLIC_API_URL=https://ozanfikrilagi.stei.fun. Buka Jelajah, pilih
Lembah Ranu, lalu lihat Kondisi jalan sekitar di Rencana Kunjungan.
Untuk perangkat fisik atau build rilis, tetapkan
EXPO_PUBLIC_INTEGRATION_URL ke alamat HTTPS layanan integrasi yang dapat
dijangkau perangkat. Compose mengikat port 18085 ke loopback secara bawaan.

Kontrak

GET /api/visit-context/lembah-ranu mengembalikan scope, demo, dan hazards
dalam JSON. Kartu kondisi jalan mencoba ulang dengan query section=hazards.
Destinasi yang belum dipetakan mengembalikan 404. Lembah Ranu adalah
skenario demo Kota Bandung.

Lululala / LintasSiaga
    https://lululala.stei.fun/api/hazards
    Dokumentasi https://lululala.stei.fun/api/docs
    Kontak teknis Kelompok Lululala K01 melalui API Registry.

Panggilan memakai bbox 107.55,-6.97,107.70,-6.85, dengan urutan
min_lon,min_lat,max_lon,max_lat. Dokumentasi LintasSiaga menyebut kuota
10 permintaan per detik per IP dengan burst 20 untuk endpoint publik ini.

Per bagian, status ready memuat data, empty berarti respons berhasil dengan
daftar kosong, stale berarti data tersimpan, dan unavailable berarti
respons terbaru tidak bisa dipakai serta tidak ada cache yang masih layak.
Layanan memberi batas waktu 4 detik dan jeda percobaan 5 detik setelah
gagal. Cache dianggap segar selama 1 menit. Saat mitra gagal, hasil berisi
laporan bisa ditampilkan sebagai stale sampai berumur 5 menit. Hasil kosong
yang sudah kedaluwarsa tidak dipakai untuk menyimpulkan kondisi jalan.

Uji

    cd integration-service
    python -m pip install -r requirements.txt
    python -m unittest discover -s tests -v

Untuk memeriksa panggilan dan status LintasSiaga:

    docker compose -f integration-service/compose.yml logs visit-context
