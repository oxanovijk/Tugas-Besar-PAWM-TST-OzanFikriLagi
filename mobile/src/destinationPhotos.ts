import type { ImageSourcePropType } from 'react-native';

type DestinationPhoto = {
  source: ImageSourcePropType;
  credit: string;
  url?: string;
  license?: string;
  licenseUrl?: string;
};

const commons = 'https://commons.wikimedia.org/wiki/File:';
const licenses = 'https://creativecommons.org/licenses/';
const demoCredit = 'Ilustrasi AI · destinasi fiktif';

const destinationPhotos = new Map<string, DestinationPhoto>([
  ['candi-borobudur', {
    source: require('../assets/destinations/candi-borobudur.jpg'),
    credit: '22Kartika',
    url: commons + 'Borobudur_Temple.jpg',
    license: 'CC BY-SA 3.0',
    licenseUrl: licenses + 'by-sa/3.0/',
  }],
  ['candi-mendut', {
    source: require('../assets/destinations/candi-mendut.jpg'),
    credit: 'Photo by CEphoto, Uwe Aranas',
    url: commons + 'Mendut_Java_Indonesia_Candi-Mendut-01.jpg',
    license: 'CC BY-SA 3.0',
    licenseUrl: licenses + 'by-sa/3.0/',
  }],
  ['candi-pawon', {
    source: require('../assets/destinations/candi-pawon.jpg'),
    credit: 'Gunawan Kartapranata',
    url: commons + 'Pawon.jpg',
    license: 'CC BY 3.0',
    licenseUrl: licenses + 'by/3.0/',
  }],
  ['candi-prambanan', {
    source: require('../assets/destinations/candi-prambanan.jpg'),
    credit: 'Crisco 1492',
    url: commons + 'Entrance_to_Prambanan,_23_November_2013.jpg',
    license: 'CC BY-SA 3.0',
    licenseUrl: licenses + 'by-sa/3.0/',
  }],
  ['candi-sewu', {
    source: require('../assets/destinations/candi-sewu.jpg'),
    credit: 'Jakub Hałun',
    url: commons + 'Candi_Sewu,_Central_Java,_Indonesia,_20220818_1348_9233.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: licenses + 'by-sa/4.0/',
  }],
  ['candi-kalasan', {
    source: require('../assets/destinations/candi-kalasan.jpg'),
    credit: 'Crisco 1492',
    url: commons + 'Kalasan_Temple_from_the_north-east,_23_November_2013.jpg',
    license: 'CC BY-SA 3.0',
    licenseUrl: licenses + 'by-sa/3.0/',
  }],
  ['gedung-merdeka', {
    source: require('../assets/destinations/gedung-merdeka.jpg'),
    credit: 'Chainwit.',
    url: commons + 'Bandung_-_Gedung_Merdeka_(2025)_-_img_06.jpg',
    license: 'CC BY 4.0',
    licenseUrl: licenses + 'by/4.0/',
  }],
  ['hotel-savoy-homann', {
    source: require('../assets/destinations/hotel-savoy-homann.jpg'),
    credit: 'BxHxTxCx (using album)',
    url: commons + 'Hotel_Savoy_Homann_(27166453832).jpg',
    license: 'CC BY-SA 2.0',
    licenseUrl: licenses + 'by-sa/2.0/',
  }],
  ['kawah-putih', {
    source: require('../assets/destinations/kawah-putih.jpg'),
    credit: 'Dave Is Killa',
    url: commons + 'A_view_of_Kawah_Putih_(White_Crater_Lake)_-_Bandung,_Indonesia,_2022-04-22.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: licenses + 'by-sa/4.0/',
  }],
  ['ranca-upas', {
    source: require('../assets/destinations/ranca-upas.jpg'),
    credit: 'Istighfa Meidianti',
    url: commons + 'Sunrise_Ranca_Upas_01.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: licenses + 'by-sa/4.0/',
  }],
  ['situ-patenggang', {
    source: require('../assets/destinations/situ-patenggang.jpg'),
    credit: 'Crisco 1492',
    url: commons + 'Boats_at_Situ_Patenggang_Lake,_2014-08-21.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: licenses + 'by-sa/4.0/',
  }],
  ['tahura-djuanda', {
    source: require('../assets/destinations/tahura-djuanda.jpg'),
    credit: 'Devitapra',
    url: commons + 'Jembatan_Tahura_Dago_-_panoramio_(1).jpg',
    license: 'CC BY-SA 3.0',
    licenseUrl: licenses + 'by-sa/3.0/',
  }],
  ['tebing-keraton', {
    source: require('../assets/destinations/tebing-keraton.jpg'),
    credit: 'Aswaralif',
    url: commons + 'Tebing_Keraton,_Ciburial,_Cimenyan,_Bandung,_Jawa_Barat,_Indonesia,_27052017.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: licenses + 'by-sa/4.0/',
  }],
  ['telaga-warna-pengilon', {
    source: require('../assets/destinations/telaga-warna-pengilon.jpg'),
    credit: 'Haridi123',
    url: commons + 'Telaga_Warna_Dieng_Jawa_Tengah.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: licenses + 'by-sa/4.0/',
  }],
  ['kawah-sikidang', {
    source: require('../assets/destinations/kawah-sikidang.jpg'),
    credit: 'AdeRiska',
    url: commons + 'Area_Kawah_Sikidang,_Dieng_Plateau.jpg',
    license: 'CC BY-SA 4.0',
    licenseUrl: licenses + 'by-sa/4.0/',
  }],
  ['goa-pindul', {
    source: require('../assets/destinations/goa-pindul.jpg'),
    credit: 'Tommy Gustaviano Yeza',
    url: commons + 'Pindul_Cave,_Indonesia.JPG',
    license: 'CC BY-SA 3.0',
    licenseUrl: licenses + 'by-sa/3.0/',
  }],
  ['air-terjun-sri-gethuk', {
    source: require('../assets/destinations/air-terjun-sri-gethuk.jpg'),
    credit: 'JV06Nofi Andari',
    url: commons + 'Air_terjun_Sri_Gethuk_Gunungkidul.jpg',
    license: 'CC BY-SA 3.0',
    licenseUrl: licenses + 'by-sa/3.0/',
  }],
  ['lembah-ranu', {
    source: require('../assets/destinations/lembah-ranu.jpg'),
    credit: demoCredit,
  }],
  ['padepokan-sora', {
    source: require('../assets/destinations/padepokan-sora.jpg'),
    credit: demoCredit,
  }],
]);

export function getDestinationPhoto(id: string): DestinationPhoto | undefined {
  return destinationPhotos.get(id);
}
