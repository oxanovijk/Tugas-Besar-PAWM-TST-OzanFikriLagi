import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';

import { catalog } from '../../src/catalog';
import { DetailIntro, DetailSection } from '../../src/detailUi';
import { getDestinationPhoto } from '../../src/destinationPhotos';
import { BackButton, color, Icon, LoadError, Loading, Page, StoryRow, textStyle } from '../../src/ui';
import { useResource } from '../../src/useResource';
import { VisitContextSection } from '../../src/VisitContextSection';

export default function DestinationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const load = useCallback((signal: AbortSignal) => catalog.getDestination(id, signal), [id]);
  const { state, retry } = useResource(load);
  const photo = state.status === 'ready' ? getDestinationPhoto(state.data.id) : undefined;
  const photoUrl = photo?.url;
  const licenseUrl = photo?.licenseUrl;
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/');

  return (
    <Page bottomSafe>
      <BackButton onPress={goBack} />
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <LoadError error={state.error} retry={retry} onBack={goBack} missingTitle="Destinasi tidak ditemukan" />}
      {state.status === 'ready' && (
        <>
          <DetailIntro title={state.data.name} meta={state.data.category + ' · ' + state.data.region} />
          {photo && (
            <View style={styles.figure}>
              <View style={styles.photoFrame}>
                <Image source={photo.source} style={styles.photo} resizeMode="cover" accessibilityLabel={state.data.name} />
              </View>
              <View style={styles.credits}>
                {photoUrl ? (
                  <Text accessibilityRole="link" style={styles.creditLink} onPress={() => Linking.openURL(photoUrl)}>
                    {'Foto: ' + photo.credit}
                  </Text>
                ) : <Text style={styles.credit}>{photo.credit}</Text>}
                {licenseUrl && (
                  <Text accessibilityRole="link" style={styles.creditLink} onPress={() => Linking.openURL(licenseUrl)}>
                    {photo.license}
                  </Text>
                )}
                {photoUrl && <Text style={styles.credit}>Foto diperkecil</Text>}
              </View>
            </View>
          )}
          <DetailSection title="Tentang destinasi">
            <Text style={textStyle.body}>{state.data.description}</Text>
          </DetailSection>
          <DetailSection title="Informasi kunjungan">
            <Text style={textStyle.body}>{state.data.visit_information}</Text>
            <View style={styles.coordinates}>
              <Icon name="map-pin" size={16} />
              <Text style={textStyle.supporting}>
                {state.data.latitude.toFixed(4) + ', ' + state.data.longitude.toFixed(4)}
              </Text>
            </View>
          </DetailSection>
          <VisitContextSection key={state.data.id} destinationId={state.data.id} />
          <DetailSection title="Cerita terkait">
            {state.data.stories.length ? state.data.stories.map((item) => (
              <StoryRow key={item.id} item={item} onPress={() => router.push({
                pathname: '/story/[id]', params: { id: item.id },
              })} />
            )) : <Text style={textStyle.supporting}>Belum ada cerita terkait.</Text>}
          </DetailSection>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  figure: { marginTop: 16 },
  photoFrame: { width: '100%', aspectRatio: 1.55, maxHeight: 360, borderRadius: 6, overflow: 'hidden', backgroundColor: color.leaf },
  photo: { width: '100%', height: '100%' },
  credits: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, marginTop: 4 },
  credit: { ...textStyle.supporting, fontSize: 12, lineHeight: 21 },
  creditLink: { ...textStyle.supporting, fontSize: 12, lineHeight: 30, textDecorationLine: 'underline' },
  coordinates: { marginTop: 8, flexDirection: 'row', gap: 6, alignItems: 'center' },
});
