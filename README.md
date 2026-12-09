# JejakNusantara

Tugas 2 TST × PWAM · Microservice katalog destinasi wisata lokal dan cerita budaya

## Arsitektur

Permintaan publik masuk lewat Cloudflare Tunnel, diteruskan ke gateway Nginx, lalu diproses oleh FastAPI. Modul Destination Catalog dan Cultural Heritage Content berjalan dalam satu microservice. SQLite menyimpan destinasi, cerita, dan relasi many-to-many dalam volume Docker `catalog-data`.

API publik menampilkan konten berstatus terbit. Data demo bersifat fiktif dan dimasukkan secara eksplisit. Nginx membatasi laju permintaan gabungan ke gateway sebesar 10 permintaan per detik dengan burst 20.

## Cara mengakses API

Akses lokal dari perangkat yang menjalankan Docker tersedia di `http://127.0.0.1:8080`. Dokumentasi interaktif ada di `/docs` dan kontrak OpenAPI ada di `/openapi.json`.

Hostname JejakNusantara untuk kelas K01 adalah [ozanfikrilagi.stei.fun](https://ozanfikrilagi.stei.fun). Dokumentasi publik tersedia melalui [Swagger](https://ozanfikrilagi.stei.fun/api/docs) dan [OpenAPI](https://ozanfikrilagi.stei.fun/api/openapi.json). Endpoint baca publik dapat digunakan langsung. Login dengan akun demo diperlukan untuk melihat profil dan mengelola favorit. Hubungi kelompok untuk akses akun demo.

- `GET /api/health` mengembalikan `{"status":"ok"}` jika database dapat dibaca.
- `GET /api/destinations` menampilkan katalog terbit. Parameter opsional `q` mencari nama, deskripsi, atau judul cerita terbit terkait. `region` dan `category` menyaring nama wilayah dan kategori.
- `GET /api/destinations/{destination_id}` menampilkan detail, koordinat, informasi kunjungan, dan ringkasan cerita terbit terkait.
- `GET /api/cultural-stories/{story_id}` menampilkan narasi, sumber, dan destinasi terbit terkait.
- `POST /api/auth/login` menerbitkan token Bearer. Gunakan token untuk `GET /api/auth/me` dan `POST /api/auth/logout`.
- `GET /api/me/favorites` menampilkan favorit akun. `PUT` dan `DELETE /api/me/favorites/{destination_id}` menambah atau menghapus favorit.

Gunakan data fiktif yang dimasukkan dengan perintah seed untuk mencoba alur berikut.

```bash
curl -fsS 'http://127.0.0.1:8080/api/destinations?q=lentera'
curl -fsS 'http://127.0.0.1:8080/api/destinations/lembah-ranu'
curl -fsS 'http://127.0.0.1:8080/api/cultural-stories/tradisi-lentera'
curl -fsS 'https://ozanfikrilagi.stei.fun/api/health'
```

ID yang tidak tersedia atau konten draf menghasilkan `404`. Parameter pencarian di atas 100 karakter menghasilkan `422`. Permintaan berlebih dapat menerima `429` dari gateway.

## Menjalankan stack dan deploy ke STB

1. Periksa arsitektur STB dengan `uname -m` dan pastikan Docker Compose tersedia. Image tunnel yang dipakai tersedia untuk Linux ARM64 dan AMD64. Untuk STB 32-bit, pilih image tunnel yang kompatibel. Ambil snapshot SQLite sebelum memperbarui layanan yang sudah berjalan.
2. Jalankan stack dari akar repo dengan perintah berikut. Jalankan perintah kedua untuk mengisi data fiktif pada lingkungan demo milik kelompok.

```bash
docker compose up -d --build --wait
docker compose exec -T core-service python -m jejaknusantara.seed_demo
curl -fsS http://127.0.0.1:8080/api/health
docker compose exec core-service python -m jejaknusantara.create_user
```

3. Untuk pemasangan baru dengan profil tunnel Compose, petakan `ozanfikrilagi.stei.fun` ke `http://gateway:80` pada tunnel kelompok. Salin `.env.example` ke `.env` jika file itu belum ada, lalu isi `TUNNEL_TOKEN` langsung di STB.
4. Jalankan `docker compose --profile tunnel up -d`. Gateway memakai port loopback host untuk uji lokal. Cloudflare meneruskan HTTPS melalui koneksi keluar dari STB.
5. Dari luar jaringan STB, uji `/api/health`, `/api/docs`, `/api/openapi.json`, dan alur destinasi → cerita → destinasi lain lewat HTTPS. Catat URL publik dan dokumentasi yang dapat diakses pada API Registry K01.

## Backup SQLite dan uji pemulihan di VM

Jalankan dari checkout yang menjalankan stack di STB. Simpan snapshot dan checksum di direktori pengguna, di luar repositori.

```bash
umask 077
backup_dir="$HOME/jejak-backups"
mkdir -p "$backup_dir"
snapshot="jejaknusantara-$(date -u +%Y%m%dT%H%M%SZ).sqlite3"
docker compose exec -T core-service python -m jejaknusantara.backup_database "/tmp/$snapshot"
docker compose cp "core-service:/tmp/$snapshot" "$backup_dir/$snapshot"
chmod 600 "$backup_dir/$snapshot"
docker compose exec -T core-service rm -- "/tmp/$snapshot"
(cd "$backup_dir" && sha256sum "$snapshot" > "$snapshot.sha256")
```

Pindahkan snapshot dan checksum ke VM melalui kanal privat. Sertakan revisi Git yang dideploy dan konfigurasi yang diperlukan untuk membangun ulang stack. Simpan token tunnel di penyimpanan rahasia kelompok.

Di VM, jalankan dari checkout revisi yang sama. Tetapkan `snapshot` ke lokasi file backup dan gunakan nama proyek baru untuk setiap percobaan agar pemulihan mendapat volume kosong.

```bash
snapshot='/lokasi/backup/jejaknusantara.sqlite3'
restore="jejak-restore-$(date -u +%Y%m%d%H%M%S)"
(cd "$(dirname "$snapshot")" && sha256sum -c "$(basename "$snapshot").sha256")
docker compose -p "$restore" build core-service
docker compose -p "$restore" run --rm --no-deps -T core-service python -c '
import os, shutil, sys
from pathlib import Path
from tempfile import TemporaryDirectory
from jejaknusantara.backup_database import create_snapshot
with TemporaryDirectory() as directory:
    incoming = Path(directory) / "backup.sqlite3"
    with incoming.open("wb") as file:
        shutil.copyfileobj(sys.stdin.buffer, file)
    create_snapshot(incoming, Path(os.environ["JEJAK_DATABASE"]))
' < "$snapshot"
JEJAK_GATEWAY_PORT=8081 docker compose -p "$restore" up -d --wait
curl -fsS http://127.0.0.1:8081/api/health
curl -fsS http://127.0.0.1:8081/api/destinations
```

Catat timestamp, hasil checksum, dan hasil uji katalog, detail destinasi serta cerita. Profil tunnel tetap nonaktif selama uji pemulihan.

## Verifikasi dan serah terima

- Dari direktori `core-service/`, pasang dependensi melalui `python -m pip install -r requirements-dev.txt` dalam virtual environment, lalu jalankan `python -m unittest discover -s tests -v`.
- Cek data tetap terbaca setelah restart kontainer. Catat hasil uji dan URL HTTPS yang sudah aktif sebelum mengumpulkan PDF dan URL repo.
- Panduan menjalankan aplikasi Android dan menguji login ada di [mobile/README.md](mobile/README.md).

## Integrasi API mitra

**Rencana Kunjungan** pada detail Lembah Ranu mengambil data titik rawan dan fasilitas kesehatan dari layanan integrasi di laptop atau host terpisah. Lingkup Kota Bandung pada layar adalah skenario demo karena lokasi destinasi JejakNusantara masih rekaan.

APK memakai hostname HTTPS JejakNusantara untuk katalog, login, dan Rencana Kunjungan. Nginx di STB meneruskan `/api/visit-context/` ke host integrasi yang diatur melalui `JEJAK_INTEGRATION_UPSTREAM`. Host integrasi harus bisa dijangkau dari STB. Siapkan host dan uji kedua API lewat hostname publik sebelum demo. VM pemulihan menyimpan backup SQLite dan tidak dipakai oleh rute aplikasi. [Cara menjalankan dan uji kontrak](integration-service/README.txt)

| Mitra | Kontrak dan akses yang tersedia |
| --- | --- |
| [Lululala / LintasSiaga](https://lululala.stei.fun/api/docs) | `GET /api/hazards?bbox=...` untuk titik rawan Kota Bandung. Endpoint ini dapat dipanggil tanpa key. Penilaian risiko rute memerlukan `X-API-Key`. |
| [Jinpachi / SetaraSehat](https://jinpachi.stei.fun/api/docs) | `GET /api/facilities?bbox=...` untuk lokasi, layanan, jam operasional, dan status kesiapan yang disediakan mitra. Daftar publik tersedia tanpa key. Endpoint rincian kesiapan memerlukan `X-API-Key`. |
