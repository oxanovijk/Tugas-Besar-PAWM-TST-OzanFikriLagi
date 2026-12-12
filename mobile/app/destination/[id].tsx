import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Image, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { DestinationDetail } from '../../src/ApiService';
import { catalog } from '../../src/catalog';
import { DestinationBookmark } from '../../src/DestinationBookmark';
import { getDestinationLocation } from '../../src/destinationLocations';
import { getDestinationPhoto } from '../../src/destinationPhotos';
import { ChoiceButton, ItinerarySection } from '../../src/ItinerarySection';
import { BackButton, color, font, Icon, LoadError, Loading, Page, StoryRow, textStyle } from '../../src/ui';
import { useResource } from '../../src/useResource';
import { VisitContextSection } from '../../src/VisitContextSection';

const sections = [
  { key: 'ringkasan', label: 'Ringkasan' },
  { key: 'itinerary', label: 'Itinerary' },
  { key: 'kondisi', label: 'Kondisi' },
] as const;

function DestinationHero({ destination, wide }: { destination: DestinationDetail; wide: boolean }) {
  const photo = getDestinationPhoto(destination.id);
  const sideBySide = wide && !!photo;
  return (
    <View style={[styles.hero, sideBySide && styles.wideHero]}>
      <View style={[styles.heroCopy, sideBySide && styles.wideHeroCopy]}>
        <Text style={styles.meta}>{destination.category} · {destination.region}</Text>
        <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 1 } })} style={[
          textStyle.title, styles.title, sideBySide && styles.wideTitle,
        ]}>{destination.name}</Text>
        <DestinationBookmark key={destination.id} destination={destination} />
      </View>
      {photo && (
        <View style={sideBySide && styles.wideFigure}>
          <View style={[styles.photoFrame, sideBySide && styles.widePhotoFrame]}>
            <Image source={photo.source} style={styles.photo} resizeMode="cover" accessibilityLabel={destination.name} />
          </View>
          <View style={styles.credits}>
            {photo.url ? (
              <Link href={photo.url} target="_blank" rel="noopener noreferrer" style={styles.creditLink}>
                {'Foto: ' + photo.credit}
              </Link>
            ) : <Text style={styles.credit}>{photo.credit}</Text>}
            {photo.licenseUrl && (
              <Link href={photo.licenseUrl} target="_blank" rel="noopener noreferrer" style={styles.creditLink}>
                {photo.license}
              </Link>
            )}
            {photo.url && <Text style={styles.credit}>Foto diperkecil</Text>}
          </View>
        </View>
      )}
    </View>
  );
}

function DestinationOverview({ destination, wide }: { destination: DestinationDetail; wide: boolean }) {
  const router = useRouter();
  const location = getDestinationLocation(destination.id);
  return (
    <View style={styles.overview}>
      <View style={[styles.overviewGroups, wide && styles.wideOverviewGroups]}>
        <View style={[styles.about, wide && styles.wideAbout]}>
          <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 2 } })} style={textStyle.section}>Tentang destinasi</Text>
          <Text style={textStyle.body}>{destination.description}</Text>
        </View>
        <View style={[styles.visit, wide && styles.wideVisit]}>
          <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 2 } })} style={styles.visitHeading}>Informasi kunjungan</Text>
          <View style={styles.address}>
            <Icon name="map-pin" size={17} />
            <View style={styles.addressCopy}>
              <Text style={styles.addressLabel}>Alamat</Text>
              <Text selectable style={textStyle.body}>
                {location?.address ?? 'Alamat lengkap belum tersedia.'}
              </Text>
            </View>
          </View>
          <Text style={[textStyle.supporting, styles.visitNote]}>{location?.visitNote ?? destination.visit_information}</Text>
        </View>
      </View>
      <View style={styles.stories}>
        <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 2 } })} style={textStyle.section}>Cerita terkait</Text>
        {destination.stories.length ? destination.stories.map((item) => (
          <StoryRow key={item.id} item={item} onPress={() => router.push({
            pathname: '/story/[id]', params: { id: item.id },
          })} />
        )) : <Text style={textStyle.supporting}>Belum ada cerita terkait.</Text>}
      </View>
    </View>
  );
}

export default function DestinationScreen() {
  const { id, lihat, durasi } = useLocalSearchParams<{ id: string; lihat?: string; durasi?: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const load = useCallback((signal: AbortSignal) => catalog.getDestination(id, signal), [id]);
  const { state, retry } = useResource(load);
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/');
  const active = lihat === 'kondisi' || lihat === 'itinerary' ? lihat : 'ringkasan';

  return (
    <Page bottomSafe wide={wide}>
      <BackButton onPress={goBack} />
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <LoadError error={state.error} retry={retry} onBack={goBack} missingTitle="Destinasi tidak ditemukan" />}
      {state.status === 'ready' && (
        <>
          <DestinationHero destination={state.data} wide={wide} />
          <View {...Platform.select({ web: { role: 'group', 'aria-label': 'Bagian destinasi' } })} style={styles.navigation}>
            {sections.map(({ key, label }) => (
              <ChoiceButton key={key} label={label} selected={active === key} onPress={() => router.setParams({ lihat: key })} variant="page" />
            ))}
          </View>
          {active === 'ringkasan' && <DestinationOverview destination={state.data} wide={wide} />}
          {active === 'itinerary' && (
            <ItinerarySection
              destinationId={state.data.id}
              wide={wide}
              overnight={durasi === '2-hari'}
              onDurationChange={(overnight) => router.setParams({ durasi: overnight ? '2-hari' : '1-hari' })}
            />
          )}
          {active === 'kondisi' && <VisitContextSection key={state.data.id} destinationId={state.data.id} wide={wide} />}
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 14, marginTop: 10 },
  wideHero: { flexDirection: 'row', alignItems: 'center', gap: 32 },
  heroCopy: { gap: 5 },
  wideHeroCopy: { flex: 1, minWidth: 0 },
  meta: { color: color.terracotta, fontFamily: font.bold, fontSize: 13, lineHeight: 20 },
  title: { fontSize: 45, lineHeight: 47 },
  wideTitle: { fontSize: 60, lineHeight: 61 },
  wideFigure: { width: '55%' },
  photoFrame: { width: '100%', aspectRatio: 1.8, maxHeight: 330, borderRadius: 8, overflow: 'hidden', backgroundColor: color.leaf },
  widePhotoFrame: { aspectRatio: 1.98 },
  photo: { width: '100%', height: '100%' },
  credits: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, marginTop: 3 },
  credit: { ...textStyle.supporting, fontSize: 12, lineHeight: 24 },
  creditLink: { ...textStyle.supporting, fontSize: 12, lineHeight: 24, textDecorationLine: 'underline' },
  navigation: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 15, borderBottomWidth: 1, borderBottomColor: color.line },
  overview: { paddingTop: 25, gap: 28 },
  overviewGroups: { gap: 22 },
  wideOverviewGroups: { flexDirection: 'row', alignItems: 'flex-start', gap: 30 },
  about: { gap: 6, maxWidth: 650 },
  wideAbout: { flex: 1, minWidth: 0 },
  visit: { gap: 8, padding: 16, borderRadius: 8, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface },
  wideVisit: { width: '40%' },
  visitHeading: { color: color.ink, fontFamily: font.display, fontSize: 27 },
  address: { marginTop: 4, flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  addressCopy: { flex: 1, minWidth: 0, gap: 3 },
  addressLabel: { ...textStyle.label, fontSize: 14 },
  visitNote: { marginTop: 3, paddingTop: 10, borderTopWidth: 1, borderTopColor: color.line },
  stories: { gap: 4, paddingTop: 17, borderTopWidth: 1, borderTopColor: color.line },
});
