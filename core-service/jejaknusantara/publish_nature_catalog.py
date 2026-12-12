import sqlite3
import sys
from pathlib import Path

from .catalog_publication import DestinationEntry, StoryEntry, publish_catalog
from .database import default_database_path


DESTINATIONS: tuple[DestinationEntry, ...] = (
    (
        "kawah-putih", "Kawah Putih", "Jawa Barat",
        "Danau kawah Gunung Patuha dengan air putih kehijauan dan tepian berbatu. Kawah Putih "
        "berada di dataran tinggi Rancabali, dekat Ranca Upas dan Situ Patenggang.",
        -7.166189, 107.402432,
        "Rancabali, Kabupaten Bandung. Cek akses ke pelataran kawah dan ikuti petunjuk pengelola di lokasi.",
    ),
    (
        "ranca-upas", "Ranca Upas", "Jawa Barat",
        "Wana wisata dataran tinggi dengan area berkemah, hutan, dan penangkaran rusa. "
        "Ranca Upas berada di koridor wisata yang sama dengan Kawah Putih.",
        -7.138489, 107.391742,
        "Rancabali, Kabupaten Bandung. Informasi area kemah dan wisata penangkaran tersedia dari pengelola Perhutani.",
    ),
    (
        "situ-patenggang", "Situ Patenggang", "Jawa Barat",
        "Danau alami di kaki Gunung Patuha dengan pemandangan kebun teh di sekitarnya. "
        "Danau ini juga dikenal sebagai Situ Patengan dan dikaitkan dengan legenda Ki Santang dan Dewi Rengganis.",
        -7.166965, 107.357534,
        "Desa Patengan, Kecamatan Rancabali, Kabupaten Bandung. Titik ini menandai danau. "
        "Gunakan akses pengunjung yang ditetapkan pengelola taman wisata.",
    ),
    (
        "tahura-djuanda", "Tahura Ir. H. Djuanda – Dago Pakar", "Jawa Barat",
        "Kawasan konservasi Bandung Utara yang memadukan hutan sekunder dengan hutan tanaman. "
        "Dago Pakar menjadi titik awal untuk menyusuri hutan dan mengenal kawasan Tebing Keraton.",
        -6.858870, 107.630732,
        "Area Dago Pakar, Bandung Utara. Tahura memiliki beberapa pintu masuk. "
        "Cek jalur yang tersedia di situs UPTD Tahura Djuanda.",
    ),
    (
        "tebing-keraton", "Tebing Keraton", "Jawa Barat",
        "Titik pandang di kawasan Tahura Ir. H. Djuanda. Dari tepi Ciburial terlihat tutupan "
        "hutan dan bentang perbukitan Bandung Utara.",
        -6.834167, 107.663333,
        "Ciharegem Puncak, Desa Ciburial, Kecamatan Cimenyan, Kabupaten Bandung. "
        "Gunakan pintu masuk Tebing Keraton dan ikuti batas area pandang.",
    ),
    (
        "telaga-warna-pengilon", "Telaga Warna dan Telaga Pengilon", "Jawa Tengah",
        "Dua danau kawah bertetangga di Dataran Tinggi Dieng. Telaga Warna dipengaruhi "
        "aktivitas hidrotermal, sedangkan air Telaga Pengilon terlihat lebih jernih.",
        -7.215141, 109.915275,
        "Dieng Wetan, Kecamatan Kejajar, Kabupaten Wonosobo. Titik ini menandai kompleks telaga. "
        "Cek akses dari pintu utama bersama pengelola kawasan.",
    ),
    (
        "kawah-sikidang", "Kawah Sikidang", "Jawa Tengah",
        "Kompleks kawah aktif di Dataran Tinggi Dieng. Uap dan lumpur yang bergolak "
        "memperlihatkan aktivitas panas bumi di permukaan.",
        -7.220070, 109.904010,
        "Dieng Kulon, Kecamatan Batur, Kabupaten Banjarnegara. "
        "Ikuti jalur pengunjung yang dibuka pengelola dan periksa status akses sebelum berangkat.",
    ),
    (
        "goa-pindul", "Goa Pindul", "DI Yogyakarta",
        "Gua karst di Desa Bejiharjo dengan aliran sungai bawah tanah. "
        "Wisata susur gua dikembangkan warga setempat dan sering dipasangkan dengan susur Sungai Oyo.",
        -7.929194, 110.653861,
        "Bejiharjo, Kecamatan Karangmojo, Kabupaten Gunungkidul. "
        "Konfirmasikan titik temu dan ketersediaan susur gua dengan operator setempat.",
    ),
    (
        "sungai-oyo-bejiharjo", "Sungai Oyo – Segmen Bejiharjo", "DI Yogyakarta",
        "Bagian Sungai Oyo di sekitar Dusun Gelaran yang dikembangkan untuk wisata susur sungai. "
        "Aliran terbuka ini memberi sudut pandang lain terhadap bentang karst dibandingkan Goa Pindul.",
        -7.9270, 110.6490,
        "Dusun Gelaran, Bejiharjo, Kecamatan Karangmojo, Kabupaten Gunungkidul. "
        "Koordinat menunjukkan area sekitar segmen wisata. Titik temu dan lintasan mengikuti operator.",
    ),
    (
        "air-terjun-sri-gethuk", "Air Terjun Sri Gethuk", "DI Yogyakarta",
        "Air terjun di tebing batu gamping Desa Bleberan. Airnya jatuh ke lembah "
        "sebelum mencapai Sungai Oyo, pada segmen yang berbeda dari wisata susur sungai di Bejiharjo.",
        -7.943180, 110.489240,
        "Bleberan, Kecamatan Playen, Kabupaten Gunungkidul. "
        "Cek jalur kunjungan ke air terjun dan kondisi akses bersama pengelola Desa Wisata Srigethuk.",
    ),
)

STORIES: tuple[StoryEntry, ...] = (
    (
        "di-kaki-gunung-patuha", "Di Kaki Gunung Patuha", "Bentang alam",
        "Kawah Putih, Ranca Upas, dan Situ Patenggang memperlihatkan tiga lanskap di Rancabali. "
        "Di Kawah Putih, air mengisi kawah di Gunung Patuha. Di Ranca Upas, wana wisata memberi ruang "
        "untuk mengenal hutan dataran tinggi dan melihat penangkaran rusa. Situ Patenggang merupakan "
        "danau alami di kaki gunung. Dalam legenda setempat, danau itu dikaitkan dengan pertemuan "
        "Ki Santang dan Dewi Rengganis.",
        "Disparekraf Kabupaten Bandung — Katalog wisata Rancabali\n"
        "https://simbarraya.bandungkab.go.id/v3/landing\n"
        "Perhutani — Ranca Upas\nhttps://www.perhutani.co.id/product/ranca-upas/\n"
        "BBKSDA Jawa Barat — Telaga Patengan\n"
        "https://ksdae.kehutanan.go.id/publikasi/berita/menikmati-nuansa-cinta-di-telaga-patengan-TnBPSY2U/",
        ("kawah-putih", "ranca-upas", "situ-patenggang"),
    ),
    (
        "hutan-bandung-utara", "Hutan Bandung Utara dari Dua Sudut", "Konservasi",
        "Dari Dago Pakar, Tahura Ir. H. Djuanda dapat dikenali lewat jalur di dalam hutan. "
        "Kawasan konservasi ini melintasi tiga wilayah administratif dan memadukan hutan sekunder "
        "dengan hutan tanaman. Tebing Keraton masih berada di dalam Tahura. Dari titik pandang di "
        "Ciburial itu, tutupan hutan dan perbukitan terlihat sebagai satu bentang.",
        "UPTD Tahura Ir. H. Djuanda — Profil kawasan\n"
        "https://tahuradjuanda.jabarprov.go.id/Tentang-Tahura\n"
        "Indonesia Travel — Tebing Keraton\n"
        "https://www.indonesia.travel/id/en/destination/java/west-java/bandung---tebing-keraton",
        ("tahura-djuanda", "tebing-keraton"),
    ),
    (
        "telaga-dan-kawah-dieng", "Telaga dan Kawah Dieng", "Geologi",
        "Telaga Warna dan Telaga Pengilon adalah dua danau kawah yang dipisahkan aliran lava andesit. "
        "Interaksi air, batuan, dan fluida hidrotermal memengaruhi warna Telaga Warna. Di sisi lain "
        "Dataran Tinggi Dieng, uap dan lumpur yang bergolak di Kawah Sikidang memperlihatkan aktivitas "
        "panas bumi di permukaan. Kedua kompleks tercatat sebagai situs warisan geologi Dieng.",
        "Badan Geologi — Warisan geologi Dieng\n"
        "https://geologi.esdm.go.id/media-center/mengenal-warisan-geologi-geoheritage-dieng\n"
        "Badan Geologi — Kompleks Telaga Warna\n"
        "https://geologi.esdm.go.id/geoheritage//pages/site/kompleks-telaga-warna",
        ("telaga-warna-pengilon", "kawah-sikidang"),
    ),
    (
        "air-di-karst-gunungkidul", "Air di Bentang Karst Gunungkidul", "Geologi",
        "Di Bejiharjo, warga mengembangkan susur Goa Pindul dan susur segmen Sungai Oyo sebagai "
        "dua cara mengenal bentang karst. Di dalam gua, air mengalir di bawah permukaan. Di segmen "
        "wisata Oyo, alirannya terbuka. Di Bleberan, pada bagian lain lembah Sungai Oyo, "
        "Air Terjun Sri Gethuk jatuh dari tebing batu gamping sebelum airnya mencapai sungai.",
        "Kementerian Pariwisata — Desa Wisata Bejiharjo\nhttps://jadesta.kemenpar.go.id/desa/bejiharjo\n"
        "Dinas Pariwisata Gunungkidul — Geosite Srigetuk\n"
        "https://wisata.gunungkidulkab.go.id/geosite-srigetuk/",
        ("goa-pindul", "sungai-oyo-bejiharjo", "air-terjun-sri-gethuk"),
    ),
)


def publish_nature_catalog(path: Path) -> None:
    publish_catalog(path, "Alam", DESTINATIONS, STORIES)


def main() -> None:
    try:
        publish_nature_catalog(default_database_path())
    except (OSError, sqlite3.Error, ValueError) as error:
        sys.exit(f"Gagal menerbitkan katalog alam. {error}")
    print(f"Katalog alam tersedia: {len(DESTINATIONS)} destinasi dan {len(STORIES)} cerita.")


if __name__ == "__main__":
    main()
