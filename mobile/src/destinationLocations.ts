type DestinationLocation = { address: string; visitNote?: string };

const locations = new Map<string, DestinationLocation>([
  ['air-terjun-sri-gethuk', { address: 'Dusun Menggoran, Desa Bleberan, Kapanewon Playen, Kabupaten Gunungkidul, Daerah Istimewa Yogyakarta.' }],
  ['candi-borobudur', { address: 'Jalan Badrawati, Desa Borobudur, Kecamatan Borobudur, Kabupaten Magelang, Jawa Tengah.' }],
  ['candi-kalasan', { address: 'Padukuhan Kalibening, Kalurahan Tirtomartani, Kapanewon Kalasan, Kabupaten Sleman, Daerah Istimewa Yogyakarta.' }],
  ['candi-mendut', { address: 'Jalan Mayor Kusen, Kelurahan Mendut, Kecamatan Mungkid, Kabupaten Magelang, Jawa Tengah.' }],
  ['candi-pawon', { address: 'Dusun Brojonalan, Desa Wanurejo, Kecamatan Borobudur, Kabupaten Magelang, Jawa Tengah.' }],
  ['candi-prambanan', { address: 'Jalan Raya Solo–Yogyakarta, Kalurahan Bokoharjo, Kapanewon Prambanan, Kabupaten Sleman, Daerah Istimewa Yogyakarta.' }],
  ['candi-sewu', { address: 'Jalan Raya Solo–Yogyakarta Km 16, Desa Bugisan, Kecamatan Prambanan, Kabupaten Klaten, Jawa Tengah.' }],
  ['gedung-merdeka', { address: 'Jalan Asia Afrika No. 65, Kelurahan Braga, Kecamatan Sumur Bandung, Kota Bandung, Jawa Barat.' }],
  ['goa-pindul', { address: 'Dusun Gelaran, Kalurahan Bejiharjo, Kapanewon Karangmojo, Kabupaten Gunungkidul, Daerah Istimewa Yogyakarta.' }],
  ['hotel-savoy-homann', { address: 'Jalan Asia Afrika No. 112, Kelurahan Cikawao, Kecamatan Lengkong, Kota Bandung, Jawa Barat 40261.' }],
  ['kawah-putih', { address: 'Pintu masuk wisata, Jalan Raya Ciwidey–Patengan Km 11, Desa Alamendah, Kecamatan Rancabali, Kabupaten Bandung, Jawa Barat.' }],
  ['kawah-sikidang', { address: 'Desa Dieng Kulon, Kecamatan Batur, Kabupaten Banjarnegara, Jawa Tengah.' }],
  ['ranca-upas', { address: 'Jalan Camp Ranca Upas, Desa Patengan, Kecamatan Rancabali, Kabupaten Bandung, Jawa Barat 40973.' }],
  ['situ-patenggang', { address: 'Jalan Situ Patenggang, Desa Patengan, Kecamatan Rancabali, Kabupaten Bandung, Jawa Barat.' }],
  ['sungai-oyo-bejiharjo', {
    address: 'Segmen wisata di Dusun Gelaran, Kalurahan Bejiharjo, Kapanewon Karangmojo, Kabupaten Gunungkidul, Daerah Istimewa Yogyakarta.',
    visitNote: 'Konfirmasikan titik temu dan lintasan dengan operator wisata setempat.',
  }],
  ['tahura-djuanda', { address: 'Pintu Dago Pakar, Kompleks Tahura Ir. H. Djuanda No. 99, Desa Ciburial, Kecamatan Cimenyan, Kabupaten Bandung, Jawa Barat.' }],
  ['tebing-keraton', { address: 'Kampung Ciharegem Puncak, Desa Ciburial, Kecamatan Cimenyan, Kabupaten Bandung, Jawa Barat.' }],
  ['telaga-warna-pengilon', { address: 'Jalan Rake Sanjaya, Desa Dieng Wetan, Kecamatan Kejajar, Kabupaten Wonosobo, Jawa Tengah.' }],
]);

export function getDestinationLocation(id: string) {
  return locations.get(id);
}
