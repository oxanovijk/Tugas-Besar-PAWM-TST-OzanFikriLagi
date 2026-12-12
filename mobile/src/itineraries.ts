const destinations = {
  'kawah-putih': { name: 'Kawah Putih', activity: 'Lihat danau kawah Gunung Patuha dari jalur pengunjung.' },
  'ranca-upas': { name: 'Ranca Upas', activity: 'Jelajahi wana wisata dan amati rusa di area penangkaran yang dibuka untuk pengunjung.' },
  'situ-patenggang': { name: 'Situ Patenggang', activity: 'Berjalan di tepian danau dan nikmati pemandangan perbukitan Rancabali.' },
  'tebing-keraton': { name: 'Tebing Keraton', activity: 'Lihat bentang hutan Bandung Utara dari titik pandang resmi.' },
  'tahura-djuanda': { name: 'Tahura Ir. H. Djuanda – Dago Pakar', activity: 'Susuri jalur hutan Dago Pakar dan lihat area Gua Jepang serta Gua Belanda.' },
  'telaga-warna-pengilon': { name: 'Telaga Warna dan Telaga Pengilon', activity: 'Susuri jalur tepian dan bandingkan warna air kedua telaga.' },
  'kawah-sikidang': { name: 'Kawah Sikidang', activity: 'Amati aktivitas kawah dari jalur pengunjung dan patuhi batas kawasan.' },
  'goa-pindul': { name: 'Goa Pindul', activity: 'Ikuti susur gua karst dengan operator setempat saat kegiatan dibuka.' },
  'sungai-oyo-bejiharjo': { name: 'Sungai Oyo – Segmen Bejiharjo', activity: 'Lanjutkan ke susur sungai terbuka di Bejiharjo bersama pemandu setempat.' },
  'air-terjun-sri-gethuk': { name: 'Air Terjun Sri Gethuk', activity: 'Jelajahi wisata air terjun di Desa Bleberan, pada segmen lain Sungai Oyo.' },
  'candi-borobudur': { name: 'Candi Borobudur', activity: 'Amati susunan teras dan stupa. Periksa jenis tiket jika ingin naik ke struktur candi.' },
  'candi-pawon': { name: 'Candi Pawon', activity: 'Cari motif kalpataru dan kinara-kinari pada relief dinding luar.' },
  'candi-mendut': { name: 'Candi Mendut', activity: 'Amati arsitektur candi dan tiga arca besar di ruang utama jika ruangnya dibuka.' },
  'candi-prambanan': { name: 'Candi Prambanan', activity: 'Mulai dari kompleks Loro Jonggrang dan cari relief Ramayana di area yang dapat dikunjungi.' },
  'candi-sewu': { name: 'Candi Sewu', activity: 'Jelajahi kompleks Buddha di utara Prambanan dan amati arca penjaga Dwarapala.' },
  'candi-kalasan': { name: 'Candi Kalasan', activity: 'Amati relief luar Candi Kalasan, situs tersendiri di sebelah barat Prambanan.' },
  'gedung-merdeka': { name: 'Gedung Merdeka', activity: 'Kunjungi Museum Konperensi Asia Afrika saat buka untuk melihat dokumentasi konferensi 1955.' },
  'hotel-savoy-homann': { name: 'Hotel Savoy Homann', activity: 'Amati fasad hotel bersejarah dari koridor Jalan Asia Afrika dan kenali perannya sebagai tempat menginap delegasi.' },
} as const;

type Stop = { period: 'Pagi' | 'Siang' | 'Sore'; optional?: boolean } & (
  { destinationId: keyof typeof destinations } | { name: string; activity: string }
);

type Day = { title: string; stops: readonly Stop[] };

type Stay = { name: string; area: string; provider: string; href: `https://${string}` };

type Itinerary = {
  area: string;
  summary: string;
  note: string;
  dayTrip: Day;
  overnight: readonly [Day, Day];
  stays: readonly Stay[];
};

const rancabaliFirstDay: Day = {
  title: 'Dari kawah ke wana wisata',
  stops: [{ destinationId: 'kawah-putih', period: 'Pagi' }, { destinationId: 'ranca-upas', period: 'Siang' }],
};

const bejiharjoDay: Day = {
  title: 'Susur gua dan sungai di Bejiharjo',
  stops: [{ destinationId: 'goa-pindul', period: 'Pagi' }, { destinationId: 'sungai-oyo-bejiharjo', period: 'Siang' }],
};

const prambananDay: Day = {
  title: 'Kompleks Prambanan dan Sewu',
  stops: [{ destinationId: 'candi-prambanan', period: 'Pagi' }, { destinationId: 'candi-sewu', period: 'Siang' }],
};

const braga: Stop = {
  period: 'Sore', optional: true, name: 'Jalan Braga',
  activity: 'Lanjutkan jalan kaki untuk melihat deretan bangunan lama di koridor Braga.',
};

const itineraries: readonly Itinerary[] = [
  {
    area: 'Rancabali',
    summary: 'Susuri danau kawah, wana wisata, dan tepian Situ Patenggang di dataran tinggi Bandung Selatan.',
    note: 'Sisakan waktu untuk Situ Patenggang. Jika waktu di Kawah Putih atau Ranca Upas bertambah, kunjungi danau pada hari kedua.',
    dayTrip: {
      title: 'Kawah, rusa, dan tepian danau',
      stops: [...rancabaliFirstDay.stops, { destinationId: 'situ-patenggang', period: 'Sore', optional: true }],
    },
    overnight: [rancabaliFirstDay, {
      title: 'Pagi di Situ Patenggang', stops: [{ destinationId: 'situ-patenggang', period: 'Pagi' }],
    }],
    stays: [
      { name: 'Bobocabin Rancaupas', area: 'Kabin di kawasan Ranca Upas, Patengan', provider: 'tiket.com', href: 'https://www.tiket.com/id-id/homes/indonesia/bobocabin-rancaupas-bandung-702001707094683987' },
      { name: 'Hotel Albis', area: 'Hotel di koridor Ciwidey–Rancabali', provider: 'Traveloka', href: 'https://www.traveloka.com/id-id/hotel/indonesia/hotel-albis-3000010007858' },
    ],
  },
  {
    area: 'Bandung Utara',
    summary: 'Lihat hutan dari Tebing Keraton, lalu jelajahi jalur di bawah naungan pepohonan Dago Pakar.',
    note: 'Tebing Keraton dan pintu utama Tahura Dago Pakar memiliki akses yang berbeda. Cek ketentuan masuk untuk masing-masing lokasi.',
    dayTrip: {
      title: 'Titik pandang dan jalur hutan',
      stops: [{ destinationId: 'tebing-keraton', period: 'Pagi' }, { destinationId: 'tahura-djuanda', period: 'Siang' }],
    },
    overnight: [
      { title: 'Jelajah hutan Dago Pakar', stops: [{ destinationId: 'tahura-djuanda', period: 'Pagi' }] },
      {
        title: 'Tebing Keraton dan seni di Dago',
        stops: [
          { destinationId: 'tebing-keraton', period: 'Pagi' },
          { name: 'Selasar Sunaryo Art Space', period: 'Siang', optional: true, activity: 'Lihat program pameran yang sedang berlangsung di ruang seni Bukit Pakar Timur.' },
        ],
      },
    ],
    stays: [
      { name: 'Dago Highland Resort', area: 'Resor di kawasan Dago Pakar', provider: 'tiket.com', href: 'https://www.tiket.com/id-id/hotel/indonesia/dago-highland-resort-412001639991969449' },
      { name: 'Swiss-Belresort Dago Heritage', area: 'Hotel di kawasan Dago Atas', provider: 'Traveloka', href: 'https://www.traveloka.com/id-id/hotel/indonesia/swiss-belresort-dago-heritage-3000020017895' },
    ],
  },
  {
    area: 'Dieng',
    summary: 'Jelajahi dua telaga yang berdampingan dan lihat jejak vulkanik Dieng di Kawah Sikidang.',
    note: 'Urutan mengikuti perkiraan waktu. Sesuaikan dengan cuaca dan akses yang diumumkan pengelola.',
    dayTrip: {
      title: 'Dua telaga dan satu kawah',
      stops: [{ destinationId: 'telaga-warna-pengilon', period: 'Pagi' }, { destinationId: 'kawah-sikidang', period: 'Siang' }],
    },
    overnight: [
      {
        title: 'Telaga dan warisan Dieng',
        stops: [
          { destinationId: 'telaga-warna-pengilon', period: 'Pagi' },
          { name: 'Kompleks Candi Arjuna', period: 'Siang', optional: true, activity: 'Lihat jajaran candi Hindu di Dieng Kulon jika ingin menambah kunjungan budaya.' },
        ],
      },
      { title: 'Jejak vulkanik di Sikidang', stops: [{ destinationId: 'kawah-sikidang', period: 'Pagi' }] },
    ],
    stays: [
      { name: 'Tani Jiwo Hostel Dieng', area: 'Hostel di Jalan Raya Dieng', provider: 'Traveloka', href: 'https://www.traveloka.com/id-id/hotel/indonesia/tani-jiwo-hostel-dieng-3000020000296' },
      { name: 'Homestay Sikunir Dieng 1', area: 'Homestay di Dieng Kulon', provider: 'Traveloka', href: 'https://www.traveloka.com/id-id/hotel/indonesia/homestay-sikunir-dieng-1-9000000123203' },
    ],
  },
  {
    area: 'Gunungkidul',
    summary: 'Padukan susur gua dan sungai di Bejiharjo, lalu kunjungi Air Terjun Sri Gethuk di Bleberan.',
    note: 'Konfirmasi kegiatan air dengan operator setempat. Alokasikan hari kedua untuk Sri Gethuk jika waktu di Bejiharjo terbatas.',
    dayTrip: {
      title: 'Wisata karst di Bejiharjo dan Bleberan',
      stops: [...bejiharjoDay.stops, { destinationId: 'air-terjun-sri-gethuk', period: 'Sore', optional: true }],
    },
    overnight: [bejiharjoDay, {
      title: 'Air terjun di Bleberan', stops: [{ destinationId: 'air-terjun-sri-gethuk', period: 'Pagi' }],
    }],
    stays: [
      { name: 'Griya Limasan Hotel', area: 'Hotel di Wonosari', provider: 'Traveloka', href: 'https://www.traveloka.com/id-id/hotel/indonesia/griya-limasan-hotel-3000010040020' },
      { name: 'Hotel Santika Gunungkidul', area: 'Hotel di kawasan Playen', provider: 'MySantika', href: 'https://www.mysantika.com/id/indonesia/gunung-kidul/hotel-santika-gunungkidul' },
    ],
  },
  {
    area: 'Borobudur',
    summary: 'Telusuri hubungan Borobudur, Pawon, dan Mendut melalui tiga situs dalam satu kawasan warisan dunia.',
    note: 'Cek ketentuan kunjungan tiap candi. Jika mengambil sesi naik struktur Borobudur, sesuaikan urutan dengan jadwal sesi tersebut.',
    dayTrip: {
      title: 'Tiga candi di Lembah Kedu',
      stops: [{ destinationId: 'candi-borobudur', period: 'Pagi' }, { destinationId: 'candi-pawon', period: 'Siang' }, { destinationId: 'candi-mendut', period: 'Sore' }],
    },
    overnight: [
      { title: 'Mengenal Borobudur', stops: [{ destinationId: 'candi-borobudur', period: 'Pagi' }] },
      { title: 'Relief Pawon dan arca Mendut', stops: [{ destinationId: 'candi-pawon', period: 'Pagi' }, { destinationId: 'candi-mendut', period: 'Siang' }] },
    ],
    stays: [
      { name: 'Hotel Sarasvati Borobudur', area: 'Hotel di sekitar Taman Wisata Candi Borobudur', provider: 'Traveloka', href: 'https://www.traveloka.com/id-id/hotel/indonesia/hotel-sarasvati-borobudur-2000000234405' },
      { name: 'Plataran Borobudur Resort and Spa', area: 'Resor di Dusun Tanjungan, Borobudur', provider: 'Traveloka', href: 'https://www.traveloka.com/id-id/hotel/indonesia/plataran-borobudur-resort-and-spa-270870' },
    ],
  },
  {
    area: 'Prambanan–Kalasan',
    summary: 'Bandingkan relief dan tata ruang candi Hindu dan Buddha di Prambanan, Sewu, dan Kalasan.',
    note: 'Prambanan dan Sewu bisa dirangkai dalam satu kunjungan kawasan. Kalasan memiliki lokasi dan akses tersendiri.',
    dayTrip: {
      title: 'Prambanan, Sewu, dan Kalasan',
      stops: [...prambananDay.stops, { destinationId: 'candi-kalasan', period: 'Sore' }],
    },
    overnight: [prambananDay, {
      title: 'Pahatan batu di Kalasan', stops: [{ destinationId: 'candi-kalasan', period: 'Pagi' }],
    }],
    stays: [
      { name: 'Amaranta Prambanan Yogyakarta', area: 'Hotel di kawasan Prambanan, Sleman', provider: 'Traveloka', href: 'https://www.traveloka.com/id-id/hotel/indonesia/amaranta-prambanan-yogyakarta--9000000966940' },
      { name: 'Abhayagiri Sumberwatu Heritage Resort', area: 'Resor di Sumberwatu, Sambirejo', provider: 'tiket.com', href: 'https://www.tiket.com/id-id/hotel/indonesia/abhayagiri-sumberwatu-heritage-resort-802001738894223698' },
    ],
  },
  {
    area: 'Asia Afrika, Bandung',
    summary: 'Ikuti jejak Konferensi Asia Afrika 1955 di Gedung Merdeka, Savoy Homann, dan koridor bersejarah pusat Bandung.',
    note: 'Sesuaikan urutan dengan jadwal Museum Konperensi Asia Afrika. Savoy Homann masih beroperasi sebagai hotel.',
    dayTrip: {
      title: 'Jejak Konferensi Asia Afrika',
      stops: [{ destinationId: 'gedung-merdeka', period: 'Pagi' }, { destinationId: 'hotel-savoy-homann', period: 'Siang' }, braga],
    },
    overnight: [
      { title: 'Sejarah konferensi di Gedung Merdeka', stops: [{ destinationId: 'gedung-merdeka', period: 'Pagi' }] },
      { title: 'Arsitektur Asia Afrika dan Braga', stops: [{ destinationId: 'hotel-savoy-homann', period: 'Pagi' }, braga] },
    ],
    stays: [
      { name: 'Hotel Savoy Homann', area: 'Hotel bersejarah di Jalan Asia Afrika', provider: 'Traveloka', href: 'https://www.traveloka.com/id-id/hotel/indonesia/hotel-savoy-homann-49768' },
      { name: 'Grand Hotel Preanger', area: 'Hotel bersejarah di Jalan Asia Afrika', provider: 'tiket.com', href: 'https://www.tiket.com/id-id/hotel/indonesia/grand-hotel-preanger-bandung-a-tribute-portfolio-hotel-907001784066763270' },
    ],
  },
];

const itineraryByDestination = new Map<string, Itinerary>(itineraries.flatMap((itinerary) =>
  itinerary.dayTrip.stops.flatMap((stop) => 'destinationId' in stop ? [[stop.destinationId, itinerary] as const] : []),
));

export function showsItinerary(destinationId: string) {
  return destinationId !== 'lembah-ranu' && destinationId !== 'padepokan-sora';
}

export function getItinerary(destinationId: string) {
  return itineraryByDestination.get(destinationId);
}

export function resolveStop(stop: Stop) {
  return 'destinationId' in stop ? { ...stop, ...destinations[stop.destinationId] } : { ...stop, destinationId: undefined };
}
