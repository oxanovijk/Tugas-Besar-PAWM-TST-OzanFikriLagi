# JejakNusantara

Tugas 2 TST × PWAM · Microservice katalog destinasi wisata lokal dan cerita budaya

## Arsitektur

Permintaan publik masuk lewat Cloudflare Tunnel ke gateway Nginx di STB. Katalog, cerita, login, dan favorit dilayani oleh `core-service`. SQLite menyimpan data core dalam volume Docker `catalog-data`. Nginx meneruskan `/api/visit-context/` ke layanan integrasi di luar STB. VM backup menyimpan snapshot SQLite untuk uji pemulihan.

API publik menampilkan konten berstatus terbit. Katalog budaya bersumber dari dokumentasi situs nyata. Data fiktif untuk pengujian dimasukkan dengan perintah terpisah. Nginx membatasi laju permintaan gabungan ke gateway sebesar 10 permintaan per detik dengan burst 20.

Domain inti menghubungkan destinasi dan cerita budaya. Sebuah cerita terbit dapat membuat beberapa destinasi muncul dalam pencarian dan menjadi jalur navigasi antartempat. Rencana Kunjungan dan Favorit mendukung eksplorasi, sementara login dan sesi menangani akses pengguna.

## Cara mengakses API

Akses lokal dari perangkat yang menjalankan Docker tersedia di `http://127.0.0.1:8080`. Dokumentasi interaktif ada di `/docs` dan kontrak OpenAPI ada di `/openapi.json`.

Hostname JejakNusantara untuk kelas K01 adalah [ozanfikrilagi.stei.fun](https://ozanfikrilagi.stei.fun). Dokumentasi publik tersedia melalui [Swagger](https://ozanfikrilagi.stei.fun/api/docs) dan [OpenAPI](https://ozanfikrilagi.stei.fun/api/openapi.json). Endpoint baca publik dapat digunakan langsung. Hubungi kelompok melalui API Registry K01 untuk akses akun demo atau API key mitra. Kredensial dibagikan melalui kanal privat.

- `GET /api/health` mengembalikan `{"status":"ok"}` jika database dapat dibaca.
- `GET /api/destinations` menampilkan katalog terbit. Parameter opsional `q` mencari nama, deskripsi, atau judul cerita terbit terkait. `region` dan `category` menyaring nama wilayah dan kategori.
- `GET /api/destinations/{destination_id}` menampilkan detail, koordinat, informasi kunjungan, dan ringkasan cerita terbit terkait.
- `GET /api/cultural-stories/{story_id}` menampilkan narasi, sumber, dan destinasi terbit terkait.
- `POST /api/auth/login` menerbitkan JWT Bearer. Gunakan token untuk `GET /api/auth/me` dan `POST /api/auth/logout`.
- `GET /api/me/favorites` menampilkan favorit akun. `PUT` dan `DELETE /api/me/favorites/{destination_id}` menambah atau menghapus favorit.
- `GET /api/partners/destinations` menyediakan katalog terbit dan filter yang sama untuk kelompok mitra lewat header `X-API-Key`.

Gunakan data fiktif yang dimasukkan dengan perintah seed untuk mencoba alur berikut.

```bash
curl -fsS 'http://127.0.0.1:8080/api/destinations?q=lentera'
curl -fsS 'http://127.0.0.1:8080/api/destinations/lembah-ranu'
curl -fsS 'http://127.0.0.1:8080/api/cultural-stories/tradisi-lentera'
curl -fsS 'https://ozanfikrilagi.stei.fun/api/health'
```

ID yang tidak tersedia atau konten draf menghasilkan `404`. Parameter pencarian di atas 100 karakter menghasilkan `422`. Permintaan berlebih dapat menerima `429` dari gateway.

### Menyiapkan akun demo dan akses mitra

Jalankan dari checkout yang mengelola database. Sediakan satu akun uji untuk penilai. Untuk tiap kelompok mitra, buat satu key, catat kelompok penerima, lalu bagikan key melalui kanal privat.

```bash
docker compose exec core-service python -m jejaknusantara.create_user
docker compose exec core-service python -m jejaknusantara.partner_keys create nama-kelompok
docker compose exec core-service python -m jejaknusantara.partner_keys revoke nama-kelompok
```

Perintah `revoke` digunakan saat akses berakhir atau perlu diganti. Setelah dicabut, buat key baru bila kelompok masih membutuhkan akses. Contoh request dari sisi mitra menggunakan variabel lokal yang sudah diisi dengan key yang diterima.

```bash
curl -fsS 'https://ozanfikrilagi.stei.fun/api/partners/destinations?q=lentera' \
  -H "X-API-Key: $JEJAK_PARTNER_API_KEY"
```

Mitra dapat menggunakan ID destinasi untuk membuka detail dan ID cerita untuk membuka daftar destinasi terkait. Contoh untuk katalog budaya setelah terbit.

```bash
curl -fsSG 'https://ozanfikrilagi.stei.fun/api/partners/destinations' \
  -H "X-API-Key: $JEJAK_PARTNER_API_KEY" \
  --data-urlencode 'region=Jawa Barat' --data-urlencode 'q=langkah bersejarah'
curl -fsS https://ozanfikrilagi.stei.fun/api/destinations/gedung-merdeka
curl -fsS https://ozanfikrilagi.stei.fun/api/cultural-stories/langkah-bersejarah
```

## Menjalankan stack lokal

Jalankan dari akar repo. Isi data fiktif dan buat akun hanya jika diperlukan pada lingkungan demo.

```bash
docker compose up -d --build --wait
docker compose exec -T core-service python -m jejaknusantara.seed_demo
curl -fsS http://127.0.0.1:8080/api/health
docker compose exec core-service python -m jejaknusantara.create_user
```

### Menerbitkan katalog destinasi

Setelah core terbaru berjalan, jalankan perintah ini dari checkout yang mengelola SQLite. Di produksi, ambil snapshot terlebih dahulu dan pakai argumen Compose yang sama dengan kontainer core aktif.

```bash
docker compose exec -T core-service python -m jejaknusantara.publish_cultural_catalog
docker compose exec -T core-service python -m jejaknusantara.publish_nature_catalog
```

Katalog budaya berisi delapan destinasi dan lima cerita. Katalog alam berisi sepuluh destinasi dan empat cerita yang menautkan Rancabali, Bandung Utara, Dieng, serta Gunungkidul. Menjalankan ulang perintah tidak membuat duplikat atau menimpa isi entri. Jika ID sudah dipakai oleh entri dengan isi berbeda, publikasi untuk katalog itu dibatalkan dalam satu transaksi. Perintah `seed_demo` disediakan untuk data uji fiktif di lingkungan pengembangan.

Koordinat candi di Kabupaten Magelang mengikuti [peta UNESCO](https://whc.unesco.org/en/list/592/maps). Koordinat Prambanan, Sewu, dan Kalasan mengikuti [Badan Informasi Geospasial](https://sinar.big.go.id/Pencarian/Detail/3899), [Registri Cagar Budaya](https://budaya.data.kemdikbud.go.id/cagarbudaya/objek/KB000346), dan [Jogja Cagar Budaya](https://jogjacagar.jogjaprov.go.id/detail/676/candi-kalasan). Koordinat Gedung Merdeka dan Hotel Savoy Homann mengikuti [Registri Cagar Budaya](https://budaya.data.kemdikbud.go.id/cagarbudaya/objek/KB000250) dan [Badan Informasi Geospasial](https://sinar.big.go.id/Pencarian/Detail/47624).

## Deploy produksi di STB

Jalankan core dan gateway di STB. Untuk Rencana Kunjungan, siapkan [layanan integrasi di host terpisah](integration-service/README.txt) yang dapat dijangkau dari STB. Host integrasi perlu tetap aktif selama demo. VM backup bisa dimatikan.

Pastikan Docker berjalan. Ambil [snapshot SQLite](#backup-sqlite-dan-uji-pemulihan-di-vm) sebelum memperbarui stack. Pertahankan nama proyek Compose lama agar volume `catalog-data` tetap sama. Jika sebelumnya memakai `-p`, sertakan nama proyek itu pada perintah Compose di bawah.

Salin `.env.example` menjadi `.env` di STB jika berkas itu belum ada. Isi `JEJAK_INTEGRATION_UPSTREAM` dengan alamat host integrasi dalam format `host:port`, misalnya `192.168.1.50:18085`. Gunakan `JEJAK_JWT_SECRET` yang acak dengan minimal 32 byte untuk produksi, lalu simpan nilai yang sama di penyimpanan rahasia kelompok untuk pemulihan. Saat variabel kosong, core membuat kunci acak dan menyimpannya di SQLite.

Pertahankan pengaturan Cloudflare yang sudah aktif. Isi `JEJAK_GATEWAY_PORT=80` jika `cloudflared` berjalan di host dan meneruskan trafik ke `http://127.0.0.1:80`. Jika tunnel dijalankan sebagai kontainer, isi `TUNNEL_TOKEN` di `.env` STB dan petakan domain ke `http://gateway:80`.

```bash
docker compose run --rm --no-deps gateway nginx -t
docker compose up -d --build --wait core-service
docker compose up -d --force-recreate --wait gateway
docker compose ps
curl -fsS "http://$(docker compose port gateway 80)/api/health"
```

Untuk tunnel yang dikelola `systemd`, cek dengan `systemctl is-active cloudflared`. Untuk tunnel Compose, jalankan `docker compose --profile tunnel up -d tunnel`. Jika STB pernah menjalankan kontainer `visit-context`, hentikan kontainer lama setelah rute ke host integrasi lolos uji. Pertahankan volume `catalog-data`.

Siapkan revisi layanan integrasi di host terpisah dan uji rute `gedung-merdeka` dari STB. Setelah rute siap, jalankan perintah pada bagian [Menerbitkan katalog destinasi](#menerbitkan-katalog-destinasi).

Deploy aplikasi mobile yang sudah menerima JWT bersama pembaruan backend. Sesi opaque yang sudah diterbitkan tetap berlaku sampai kedaluwarsa. Build mobile sebelum pembaruan JWT perlu diperbarui agar bisa membaca format login baru.

Uji rute berikut dari luar jaringan STB. Respons Rencana Kunjungan gabungan memuat `hazards` dan `facilities`. Setiap filter harus mengembalikan bagian yang diminta dengan status `ready` atau `empty`.

```bash
curl -fsS https://ozanfikrilagi.stei.fun/api/health
curl -fsS https://ozanfikrilagi.stei.fun/api/destinations
curl -fsS https://ozanfikrilagi.stei.fun/api/visit-context/gedung-merdeka
curl -fsS 'https://ozanfikrilagi.stei.fun/api/visit-context/gedung-merdeka?section=hazards'
curl -fsS 'https://ozanfikrilagi.stei.fun/api/visit-context/gedung-merdeka?section=facilities'
```

Coba login dan buka profil dari APK yang sudah mendukung JWT. Uji juga `GET /api/partners/destinations`. Endpoint harus merespons `401` tanpa key dan `200` dengan key mitra yang masih aktif. Gunakan contoh header di bagian akses mitra.

## Backup SQLite dan uji pemulihan di VM

Jadwalkan backup berkala pada STB dan ambil snapshot sebelum pembaruan. Jalankan dari checkout yang menjalankan stack di STB. Simpan snapshot dan checksum di direktori pengguna, di luar repositori.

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

Catat timestamp, hasil checksum, dan hasil uji katalog, detail destinasi serta cerita. Profil tunnel tetap nonaktif selama uji pemulihan. Jika snapshot lama dipakai kembali untuk produksi, cabut ulang API key yang sudah dicabut sejak snapshot dibuat sebelum membuka akses publik.

## Verifikasi dan serah terima

- Dari direktori `core-service/`, pasang dependensi melalui `python -m pip install -r requirements-dev.txt` dalam virtual environment, lalu jalankan `python -m unittest discover -s tests -v`.
- Cek data tetap terbaca setelah restart kontainer. Catat hasil uji dan URL HTTPS yang sudah aktif sebelum mengumpulkan PDF dan URL repo.
- Panduan menjalankan aplikasi Android dan menguji login ada di [mobile/README.md](mobile/README.md).

## Integrasi API mitra

**Rencana Kunjungan** pada detail Gedung Merdeka memakai koordinat gedung yang sebenarnya. Layanan integrasi di luar STB mengambil titik rawan dan fasilitas kesehatan dalam radius 5 km. Jarak fasilitas dihitung dalam garis lurus. Lembah Ranu masih tersedia sebagai skenario fiktif untuk pengujian.

APK memakai hostname HTTPS JejakNusantara untuk katalog, login, dan Rencana Kunjungan. Gateway mengarahkan permintaan Rencana Kunjungan ke host integrasi sesuai `JEJAK_INTEGRATION_UPSTREAM`. [Cara menjalankan dan uji kontrak](integration-service/README.txt)

| Mitra | Kontrak dan akses yang tersedia |
| --- | --- |
| [Lululala / LintasSiaga](https://lululala.stei.fun/api/docs) | `GET /api/hazards?bbox=...` untuk titik rawan Kota Bandung. Endpoint ini dapat dipanggil tanpa key. Penilaian risiko rute memerlukan `X-API-Key`. |
| [Jinpachi / SetaraSehat](https://jinpachi.stei.fun/api/docs) | `GET /api/facilities?bbox=...` untuk lokasi, layanan, jam operasional, dan status kesiapan yang disediakan mitra. Daftar publik tersedia tanpa key. Endpoint rincian kesiapan memerlukan `X-API-Key`. |
