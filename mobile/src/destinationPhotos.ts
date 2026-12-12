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
