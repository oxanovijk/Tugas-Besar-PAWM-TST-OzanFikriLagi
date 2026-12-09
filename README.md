# JejakNusantara

Tugas 2 TST × PWAM · Microservice katalog destinasi wisata lokal dan cerita budaya

## Arsitektur

Permintaan publik masuk lewat Cloudflare Tunnel ke gateway Nginx di STB. Katalog, cerita, login, dan favorit dilayani oleh `core-service`. Nginx meneruskan `/api/visit-context/` ke `visit-context:8080` pada jaringan Docker internal STB. SQLite menyimpan data aplikasi dalam volume Docker `catalog-data`.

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

## Menjalankan stack lokal

Jalankan dari akar repo. Isi data fiktif dan buat akun hanya jika diperlukan pada lingkungan demo.

```bash
docker compose up -d --build --wait
docker compose exec -T core-service python -m jejaknusantara.seed_demo
curl -fsS http://127.0.0.1:8080/api/health
docker compose exec core-service python -m jejaknusantara.create_user
```

## Deploy produksi di STB

API inti dan Rencana Kunjungan berjalan di STB. Laptop dan VM backup bisa dimatikan. Pastikan Docker berjalan dan periksa arsitektur STB dengan `uname -m`. Ambil [snapshot SQLite](#backup-sqlite-dan-uji-pemulihan-di-vm) sebelum memperbarui stack yang sudah dipakai.

Untuk checkout STB yang sudah menerima konfigurasi secara manual, pindahkan dulu salinan `integration-service/Dockerfile.stb` yang masih *untracked* ke direktori cadangan di luar repo sebelum `git pull --ff-only origin main`. Setelah pull, gunakan kedua file Compose di bawah. Pertahankan nama proyek Compose lama agar volume `catalog-data` tetap sama. Jika sebelumnya memakai `-p`, sertakan nilai yang sama di fungsi `stb_compose`.

Salin `.env.example` menjadi `.env` di STB jika berkas itu belum ada. Isi `JEJAK_GATEWAY_PORT=80` jika Cloudflare Tunnel berjalan di host dan meneruskan trafik ke `http://127.0.0.1:80`. File `docker-compose.stb.yml` mengatur alamat upstream integrasi. Pertahankan konfigurasi tunnel yang sudah aktif. Untuk instalasi baru yang menjalankan tunnel sebagai kontainer, isi `TUNNEL_TOKEN` langsung di `.env` STB dan petakan domain ke `http://gateway:80`.

Dari akar repo di STB, siapkan image `core-service` lebih dulu pada instalasi baru atau saat kode inti berubah. Layanan integrasi memakai ulang image inti untuk menghemat ruang penyimpanan.

```bash
stb_compose() { docker compose -f docker-compose.yml -f docker-compose.stb.yml "$@"; }

# Instalasi baru atau pembaruan kode inti.
DOCKER_BUILDKIT=0 stb_compose build core-service

# Bangun integrasi dan pastikan kedua layanan sehat sebelum memperbarui gateway.
DOCKER_BUILDKIT=0 stb_compose build visit-context
stb_compose up -d --no-build --wait --wait-timeout 120 core-service visit-context
stb_compose run --rm --no-deps gateway nginx -t
stb_compose up -d --no-build --wait gateway
stb_compose ps
curl -fsS "http://$(stb_compose port gateway 80)/api/health"
```

Untuk tunnel yang dikelola `systemd`, cek dengan `systemctl is-active cloudflared`. Jika tunnel dijalankan lewat Compose, jalankan `stb_compose --profile tunnel up -d tunnel`.

Uji rute berikut dari luar jaringan STB. Respons Rencana Kunjungan gabungan memuat `hazards` dan `facilities`. Setiap filter harus mengembalikan bagian yang diminta dengan status `ready` atau `empty`.

```bash
curl -fsS https://ozanfikrilagi.stei.fun/api/health
curl -fsS https://ozanfikrilagi.stei.fun/api/destinations
curl -fsS https://ozanfikrilagi.stei.fun/api/visit-context/lembah-ranu
curl -fsS 'https://ozanfikrilagi.stei.fun/api/visit-context/lembah-ranu?section=hazards'
curl -fsS 'https://ozanfikrilagi.stei.fun/api/visit-context/lembah-ranu?section=facilities'
```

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

**Rencana Kunjungan** pada detail Lembah Ranu mengambil data titik rawan dan fasilitas kesehatan dari layanan integrasi di STB. Lingkup Kota Bandung pada layar adalah skenario demo karena lokasi destinasi JejakNusantara masih rekaan.

APK memakai hostname HTTPS JejakNusantara untuk katalog, login, dan Rencana Kunjungan. Layanan integrasi juga bisa dijalankan tersendiri saat pengembangan. [Cara menjalankan dan uji kontrak](integration-service/README.txt)

| Mitra | Kontrak dan akses yang tersedia |
| --- | --- |
| [Lululala / LintasSiaga](https://lululala.stei.fun/api/docs) | `GET /api/hazards?bbox=...` untuk titik rawan Kota Bandung. Endpoint ini dapat dipanggil tanpa key. Penilaian risiko rute memerlukan `X-API-Key`. |
| [Jinpachi / SetaraSehat](https://jinpachi.stei.fun/api/docs) | `GET /api/facilities?bbox=...` untuk lokasi, layanan, jam operasional, dan status kesiapan yang disediakan mitra. Daftar publik tersedia tanpa key. Endpoint rincian kesiapan memerlukan `X-API-Key`. |
