import { Link, Redirect, useRouter } from 'expo-router';
import { Image, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useAccount } from '../src/AccountProvider';
import { getDestinationPhoto } from '../src/destinationPhotos';
import { Brand, Button, color, font, Loading, Page, textStyle } from '../src/ui';

const photo = getDestinationPhoto('ranca-upas');

export default function WelcomeScreen() {
  const router = useRouter();
  const { continueAsGuest, session } = useAccount();
  const { width, height } = useWindowDimensions();
  const wide = width >= 860;

  if (session.status === 'checking') return <Page bottomSafe><Loading message="Membuka JejakNusantara…" /></Page>;
  if (session.status === 'signedIn') return <Redirect href="/" />;

  const picture = photo && (
    <View style={[styles.figure, wide && styles.figureWide]}>
      <View style={[styles.photoFrame, { height: wide ? 420 : Math.min(220, Math.max(140, height * 0.26)) }]}>
        <Image source={photo.source} style={styles.photo} resizeMode="cover" accessible={false} />
      </View>
      <View style={styles.caption}>
        <Text style={styles.place}>Ranca Upas · Bandung Selatan</Text>
        <View style={styles.attribution}>
          {photo.url && <Link href={photo.url} target="_blank" rel="noopener noreferrer" style={styles.credit}>{photo.credit}</Link>}
          {photo.licenseUrl && <Link href={photo.licenseUrl} target="_blank" rel="noopener noreferrer" style={styles.credit}>{photo.license}</Link>}
          <Text style={styles.creditText}>Foto diperkecil</Text>
        </View>
      </View>
    </View>
  );

  return (
    <Page bottomSafe wide={wide}>
      <Brand />
      <View style={[styles.hero, wide && styles.heroWide]}>
        {!wide && picture}
        <View style={[styles.copy, wide && styles.copyWide]}>
          <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 1 } })} style={[styles.title, wide && styles.titleWide]}>
            Jelajahi Nusantara
          </Text>
          <Text style={[textStyle.body, styles.description]}>Temukan destinasi alam dan budaya, susun rute kunjungan, dan simpan tempat yang ingin Anda datangi.</Text>
          <View style={styles.actions}>
            <Button icon="arrow-right" onPress={() => router.push({ pathname: '/auth', params: { mode: 'daftar', from: 'welcome' } })}>Daftar</Button>
            <Button variant="outline" onPress={() => router.push({ pathname: '/auth', params: { mode: 'masuk', from: 'welcome' } })}>Masuk</Button>
            <Button variant="plain" onPress={() => { continueAsGuest(); router.replace('/'); }}>Lanjutkan sebagai tamu</Button>
          </View>
        </View>
        {wide && picture}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  hero: { marginTop: 10, gap: 20 },
  heroWide: { flexDirection: 'row', alignItems: 'center', gap: 46, marginTop: 40 },
  copy: { gap: 8 },
  copyWide: { flex: 1, minWidth: 0 },
  title: { color: color.ink, fontFamily: font.display, fontSize: 50, lineHeight: 51, letterSpacing: -0.9 },
  titleWide: { fontSize: 73, lineHeight: 74, letterSpacing: -1.7 },
  description: { maxWidth: 420 },
  actions: { gap: 8, marginTop: 12, maxWidth: 370, width: '100%' },
  figure: { minWidth: 0 },
  figureWide: { width: '53%' },
  photoFrame: { backgroundColor: color.leaf, borderRadius: 8, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  caption: { paddingTop: 5, gap: 1 },
  place: { color: color.ink, fontFamily: font.medium, fontSize: 13, lineHeight: 19 },
  attribution: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  creditText: { ...textStyle.supporting, fontSize: 12 },
  credit: { ...textStyle.supporting, fontSize: 12, textDecorationLine: 'underline' },
});
