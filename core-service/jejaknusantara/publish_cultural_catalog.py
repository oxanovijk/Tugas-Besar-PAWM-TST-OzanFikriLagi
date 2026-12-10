import sqlite3
import sys
from pathlib import Path

from .database import connect, default_database_path, initialize


DESTINATIONS = (
    (
        "candi-borobudur", "Candi Borobudur", "Jawa Tengah",
        "Monumen Buddha dari abad ke-8 dan ke-9 di Lembah Kedu. Teras bertingkat, relief, dan stupa "
        "menjadi titik awal untuk mengenal hubungannya dengan Pawon dan Mendut.",
        -7.607778, 110.203861,
        "Desa Borobudur, Kecamatan Borobudur, Kabupaten Magelang. Cek pilihan akses pelataran "
        "dan akses naik ke struktur candi di situs pengelola Taman Wisata Candi.",
    ),
    (
        "candi-mendut", "Candi Mendut", "Jawa Tengah",
        "Candi Buddha dengan tiga arca besar di ruang utama. Mendut menjadi titik awal kirab Waisak "
        "menuju Borobudur yang didokumentasikan Kementerian Agama.",
        -7.604861, 110.230111,
        "Kelurahan Mendut, Kecamatan Mungkid, Kabupaten Magelang. Cek informasi kunjungan "
        "di Dinas Pariwisata Kabupaten Magelang.",
    ),
    (
        "candi-pawon", "Candi Pawon", "Jawa Tengah",
        "Candi kecil di antara Borobudur dan Mendut. Relief dinding luarnya memuat motif pohon "
        "kalpataru dan kinara-kinari, sosok yang memadukan unsur manusia dan burung.",
        -7.606083, 110.219611,
        "Dusun Brojonalan, Desa Wanurejo, Kecamatan Borobudur, Kabupaten Magelang. "
        "Cek informasi kunjungan di Dinas Pariwisata Kabupaten Magelang.",
    ),
    (
        "candi-prambanan", "Candi Prambanan", "DI Yogyakarta",
        "Kompleks candi Hindu yang juga dikenal sebagai Loro Jonggrang. Relief Ramayana "
        "menampilkan epos melalui pahatan batu. Candi Sewu berada di kawasan warisan yang sama.",
        -7.752000, 110.491222,
        "Bokoharjo, Kapanewon Prambanan, Kabupaten Sleman. Cek akses kawasan Prambanan "
        "melalui pengelola Taman Wisata Candi.",
    ),
    (
        "candi-sewu", "Candi Sewu", "Jawa Tengah",
        "Kompleks candi Buddha di utara Candi Prambanan. Candi induk dikelilingi candi-candi kecil. "
        "Arca Dwarapala menjaga pintu masuk, sementara prasasti mengaitkan situs ini dengan Mañjuśrī.",
        -7.743930, 110.492844,
        "Desa Bugisan, Kecamatan Prambanan, Kabupaten Klaten. Cek akses ke Candi Sewu "
        "melalui pengelola kawasan Prambanan.",
    ),
    (
        "candi-kalasan", "Candi Kalasan", "DI Yogyakarta",
        "Candi Buddha yang dikaitkan dengan Prasasti Kalasan tahun 778 M tentang pendirian bangunan "
        "suci untuk Dewi Tara. Dinding luarnya memuat relief figur Bodhisattwa dengan bunga teratai.",
        -7.767365, 110.472558,
        "Kalibening, Tirtomartani, Kapanewon Kalasan, Kabupaten Sleman. "
        "Informasi situs tersedia di Jogja Cagar Budaya.",
    ),
    (
        "gedung-merdeka", "Gedung Merdeka", "Jawa Barat",
        "Tempat pembukaan Konferensi Asia Afrika 1955. Museum Konperensi Asia Afrika di gedung ini "
        "menyimpan dokumentasi konferensi dan diorama pembukaannya.",
        -6.921217, 107.609178,
        "Jalan Asia Afrika No. 65, Braga, Kecamatan Sumur Bandung, Kota Bandung. "
        "Lihat jadwal dan reservasi melalui Museum Konperensi Asia Afrika.",
    ),
    (
        "hotel-savoy-homann", "Hotel Savoy Homann", "Jawa Barat",
        "Hotel bersejarah yang menampung peserta Konferensi Asia Afrika 1955. Sebagian delegasi "
        "berjalan dari sini menuju Gedung Merdeka untuk menghadiri pembukaan.",
        -6.921836, 107.610346,
        "Jalan Asia Afrika No. 112, Kecamatan Lengkong, Kota Bandung. "
        "Hotel masih beroperasi. Cek akses interior melalui pengelola hotel.",
    ),
)

STORIES = (
    (
        "tiga-candi-satu-sumbu", "Tiga Candi dalam Satu Sumbu", "Sejarah",
        "Dari Mendut di sisi timur, Pawon dan Borobudur terletak pada satu sumbu. Ketiganya merupakan "
        "bagian dari satu situs Warisan Dunia UNESCO. Mendut dikenal dengan arca Buddha dan dua "
        "Bodhisattwa pendamping, Pawon menyimpan relief di dinding luar, dan Borobudur berbentuk "
        "monumen bertingkat yang berpuncak pada stupa. Fungsi awal Pawon masih memiliki beberapa tafsir.",
        "UNESCO — Borobudur Temple Compounds\nhttps://whc.unesco.org/en/list/592/\n"
        "Dinas Pariwisata Kabupaten Magelang — Candi Pawon\n"
        "https://pariwisata.magelangkab.go.id/home/detail/candi-pawon-/634",
        ("candi-mendut", "candi-pawon", "candi-borobudur"),
    ),
    (
        "kirab-waisak-mendut-borobudur", "Kirab Waisak dari Mendut ke Borobudur", "Tradisi",
        "Pada 31 Mei 2026, umat Buddha berjalan dari Mendut menuju Borobudur dalam rangkaian "
        "Tri Suci Waisak. Api Dharma dari Mrapen, Grobogan, dan Air Berkah dari Umbul Jumprit, "
        "Temanggung, disemayamkan di Mendut sebelum dibawa ke Borobudur. Kirab ini memperlihatkan "
        "peran kedua candi dalam praktik keagamaan masa kini.",
        "Ditjen Bimas Buddha, Kementerian Agama — Kirab Waisak 2026\n"
        "https://bimasbuddha.kemenag.go.id/semarak-waisak-2026-ribuan-umat-buddha-ikuti-kirab-"
        "dari-candi-mendut-ke-candi-borobudur-berita-1878.html",
        ("candi-mendut", "candi-borobudur"),
    ),
    (
        "prambanan-sewu-dua-tradisi", "Prambanan dan Sewu, Dua Tradisi dalam Satu Kawasan", "Sejarah",
        "Relief Ramayana di Prambanan merupakan peninggalan seni pahat bercorak Hindu. Di utaranya, "
        "Candi Sewu memperlihatkan susunan kompleks Buddha dengan candi induk, deretan candi kecil, "
        "dan arca penjaga. Kedua kompleks menjadi bagian dari kawasan Warisan Dunia Prambanan "
        "di perbatasan DI Yogyakarta dan Jawa Tengah.",
        "UNESCO — Prambanan Temple Compounds\nhttps://whc.unesco.org/en/list/642/",
        ("candi-prambanan", "candi-sewu"),
    ),
    (
        "prasasti-kalasan-sewu", "Jejak Prasasti di Kalasan dan Sewu", "Sejarah",
        "Prasasti Kalasan bertahun 778 M menyebut bangunan suci untuk Dewi Tara. Untuk memahami "
        "kaitan Candi Sewu dengan Mañjuśrī, arkeolog mengkaji Prasasti Kelurak tahun 782 M dan "
        "Prasasti Mañjuśrīgṛha tahun 792 M. Ketiga prasasti memberi petunjuk tentang perkembangan "
        "bangunan dan praktik keagamaan Buddha di Jawa pada akhir abad ke-8.",
        "Harriyadi dan Agus Aris Munandar — AMERTA, Penerbit BRIN (2026)\n"
        "https://ejournal.brin.go.id/amerta/article/view/13432\n"
        "Jogja Cagar Budaya — Candi Kalasan\nhttps://jogjacagar.jogjaprov.go.id/detail/676/candi-kalasan",
        ("candi-kalasan", "candi-sewu"),
    ),
    (
        "langkah-bersejarah", "Langkah Bersejarah di Jalan Asia Afrika", "Sejarah",
        "Pada pagi 18 April 1955, delegasi berjalan dari Hotel Homann dan Hotel Preanger menuju "
        "Gedung Merdeka untuk menghadiri pembukaan Konferensi Asia Afrika. Warga Bandung menyambut "
        "mereka di sepanjang Jalan Asia Afrika. Perjalanan itu kemudian dikenal sebagai Langkah "
        "Bersejarah. Pada 24 April 2015, peringatan 60 tahun konferensi membuka rangkaian acara "
        "di Bandung dengan napak tilas dari Savoy Homann ke Gedung Merdeka.",
        "Museum Konperensi Asia Afrika, Kementerian Luar Negeri — KAA 1955 dan peringatan 2015\n"
        "https://mkaa.kemlu.go.id/halaman/KAA-1955\nhttps://mkaa.kemlu.go.id/halaman/KTT-AA-2015",
        ("gedung-merdeka", "hotel-savoy-homann"),
    ),
)


def publish_cultural_catalog(path: Path) -> None:
    initialize(path)
    with connect(path) as database:
        database.executemany("""
            INSERT INTO destinations (
                id, name, region, description, latitude, longitude, visit_information, category, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Budaya', 'published')
            ON CONFLICT (id) DO NOTHING
        """, DESTINATIONS)
        for destination_id, *fields in DESTINATIONS:
            row = database.execute("""
                SELECT name, region, description, latitude, longitude, visit_information, category, status
                FROM destinations WHERE id = ?
            """, (destination_id,)).fetchone()
            if row is None or tuple(row) != (*fields, "Budaya", "published"):
                raise ValueError(f"ID destinasi sudah dipakai oleh entri berbeda: {destination_id}")

        database.executemany("""
            INSERT INTO cultural_stories (id, title, category, narrative, source, status)
            VALUES (?, ?, ?, ?, ?, 'published')
            ON CONFLICT (id) DO NOTHING
        """, (story[:-1] for story in STORIES))
        for story_id, title, category, narrative, source, destination_ids in STORIES:
            row = database.execute("""
                SELECT title, category, narrative, source, status FROM cultural_stories WHERE id = ?
            """, (story_id,)).fetchone()
            if row is None or tuple(row) != (title, category, narrative, source, "published"):
                raise ValueError(f"ID cerita sudah dipakai oleh entri berbeda: {story_id}")
            database.executemany("""
                INSERT INTO destination_stories (destination_id, story_id) VALUES (?, ?)
                ON CONFLICT (destination_id, story_id) DO NOTHING
            """, ((destination_id, story_id) for destination_id in destination_ids))


def main() -> None:
    try:
        publish_cultural_catalog(default_database_path())
    except (OSError, sqlite3.Error, ValueError) as error:
        sys.exit(f"Gagal menerbitkan katalog budaya. {error}")
    print(f"Katalog budaya tersedia: {len(DESTINATIONS)} destinasi dan {len(STORIES)} cerita.")


if __name__ == "__main__":
    main()
