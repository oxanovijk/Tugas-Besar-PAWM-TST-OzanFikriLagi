import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Image, Keyboard, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from 'react-native';

import { useAccount } from '../../src/AccountProvider';
import type { Destination } from '../../src/ApiService';
import { getDestinationPhoto } from '../../src/destinationPhotos';
import { Brand, Chip, color, Feedback, font, Icon, LoadError, Loading, Page, textStyle } from '../../src/ui';
import { useExploreCatalog } from '../../src/useExploreCatalog';

function DestinationTile({ item, width, onPress }: {
  item: Destination;
  width: number;
  onPress: () => void;
}) {
  const photo = getDestinationPhoto(item.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.name + ', ' + item.category + ', ' + item.region}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { width }, pressed && styles.pressed]}
    >
      <View style={styles.tileMedia}>
        {photo
          ? <Image source={photo.source} style={styles.image} resizeMode="cover" accessible={false} />
          : <Icon name="map-pin" tint={color.muted} />}
      </View>
      <Text style={styles.tileCategory}>{item.category}</Text>
      <Text style={styles.tileName}>{item.name}</Text>
      <Text style={styles.tileRegion}>{item.region}</Text>
    </Pressable>
  );
}

const cover = getDestinationPhoto('candi-borobudur');

export default function ExploreScreen() {
  const { canBrowse, session } = useAccount();
  if (canBrowse) return <ExploreCatalog />;
  if (session.status === 'checking') return <Page><Loading message="Membuka JejakNusantara…" /></Page>;
  return <Redirect href="/welcome" />;
}

function ExploreCatalog() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const columns = wide ? 3 : width >= 355 ? 2 : 1;
  const gap = wide ? 22 : 14;
  const tileWidth = Math.floor((Math.min(width, 1060) - 40 - gap * (columns - 1)) / columns);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('');
  const [category, setCategory] = useState('');
  const [showRegions, setShowRegions] = useState(false);
  const { state, retry, categories, regions } = useExploreCatalog({ query, region, category });
  const filtered = Boolean(query || region || category);

  function submitSearch() {
    Keyboard.dismiss();
    const term = draft.trim();
    if (term === query) retry();
    else setQuery(term);
  }

  function clearSearch() {
    setDraft('');
    setQuery('');
  }

  function resetFilters() {
    clearSearch();
    setRegion('');
    setCategory('');
    setShowRegions(false);
  }

  function openDestination(id: string) {
    router.push({ pathname: '/destination/[id]', params: { id } });
  }

  return (
    <Page wide>
      <View style={styles.masthead}><Brand /></View>

      <View style={[styles.hero, wide && styles.heroWide]}>
        <View style={styles.heroCopy}>
          <Text accessibilityRole="header" style={[styles.heroTitle, wide && styles.heroTitleWide]}>
            Jelajahi Nusantara
          </Text>
          <Text style={styles.heroDescription}>Temukan destinasi alam dan cerita budaya di balik tempat yang Anda kunjungi.</Text>
        </View>
        {cover && (
          <View style={[styles.heroFigure, wide && styles.heroFigureWide]}>
            <Image
              source={cover.source}
              accessibilityLabel="Candi Borobudur di Magelang"
              style={[styles.heroImage, wide && styles.heroImageWide]}
              resizeMode="cover"
            />
            <Text style={styles.heroCaption}>Candi Borobudur, Jawa Tengah</Text>
          </View>
        )}
      </View>

      <View style={styles.catalog}>
        <View style={styles.resultsHeader}>
          <Text accessibilityRole="header" style={textStyle.section}>Katalog destinasi</Text>
          {state.status === 'ready' && <Text style={styles.resultCount} accessibilityLiveRegion="polite">{state.data.length + ' tempat'}</Text>}
        </View>

        <View style={styles.search}>
          <Icon name="search" size={20} tint={color.muted} />
          <TextInput
            accessibilityLabel="Cari destinasi atau cerita"
            placeholder="Cari destinasi atau cerita"
            placeholderTextColor={color.muted}
            style={styles.searchInput}
            maxLength={100}
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={submitSearch}
            returnKeyType="search"
            selectionColor={color.forest}
          />
          {draft.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="Hapus pencarian" onPress={clearSearch} style={styles.searchClear}>
              <Icon name="x" size={18} />
            </Pressable>
          )}
          <Pressable accessibilityRole="button" onPress={submitSearch} style={styles.searchAction}>
            <Text style={styles.searchLabel}>Cari</Text>
          </Pressable>
        </View>

        {(categories.length > 0 || regions.length > 1) && (
          <View style={styles.filters}>
            {categories.length > 0 && (
              <View accessibilityLabel="Kategori" style={styles.chips}>
                <Chip label="Semua" selected={!category} onPress={() => category ? setCategory('') : retry()} />
                {categories.map((name) => (
                  <Chip key={name} label={name} selected={category === name} onPress={() => setCategory(category === name ? '' : name)} />
                ))}
              </View>
            )}
            {regions.length > 1 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={region ? 'Wilayah: ' + region : 'Filter wilayah'}
                accessibilityState={{ expanded: showRegions }}
                onPress={() => setShowRegions(!showRegions)}
                style={styles.regionButton}
              >
                <Icon name="sliders" size={15} />
                <Text style={styles.regionLabel}>{region || 'Wilayah'}</Text>
                <Icon name={showRegions ? 'chevron-up' : 'chevron-down'} size={14} />
              </Pressable>
            )}
          </View>
        )}

        {showRegions && regions.length > 1 && (
          <View accessibilityLabel="Pilihan wilayah" style={styles.regionChoices}>
            <Chip label="Semua wilayah" selected={!region} onPress={() => { setRegion(''); setShowRegions(false); }} />
            {regions.map((name) => (
              <Chip key={name} label={name} selected={region === name} onPress={() => { setRegion(name); setShowRegions(false); }} />
            ))}
          </View>
        )}

        {state.status === 'loading' && <Loading message="Memuat destinasi…" />}
        {state.status === 'error' && <LoadError error={state.error} retry={retry} />}
        {state.status === 'ready' && (
          state.data.length ? (
            <View style={[styles.grid, { columnGap: gap }]}>
              {state.data.map((item) => (
                <DestinationTile key={item.id} item={item} width={tileWidth} onPress={() => openDestination(item.id)} />
              ))}
            </View>
          ) : (
            <Feedback
              title={filtered ? 'Destinasi tidak ditemukan' : 'Katalog masih kosong'}
              description={filtered ? 'Coba kata kunci, kategori, atau wilayah lain.' : 'Coba lagi untuk memeriksa pembaruan katalog.'}
              action={filtered ? 'Hapus filter' : 'Muat ulang'}
              onPress={filtered ? resetFilters : retry}
            />
          )
        )}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  masthead: { borderBottomWidth: 1, borderBottomColor: color.line, paddingBottom: 4 },
  hero: { paddingTop: 20, gap: 14 },
  heroWide: { flexDirection: 'row', alignItems: 'center', gap: 32, paddingTop: 26 },
  heroCopy: { flexShrink: 1 },
  heroTitle: { fontFamily: font.display, fontSize: 51, lineHeight: 54, letterSpacing: -1.35, color: color.ink },
  heroTitleWide: { fontSize: 74, lineHeight: 75, letterSpacing: -2 },
  heroDescription: { ...textStyle.supporting, fontSize: 15, lineHeight: 22, marginTop: 5, maxWidth: 340 },
  heroFigure: { minWidth: 0 },
  heroFigureWide: { width: '55%' },
  heroImage: { width: '100%', height: 170, borderRadius: 7, backgroundColor: color.leaf },
  heroImageWide: { height: 246 },
  heroCaption: { color: color.muted, fontFamily: font.body, fontSize: 11, textAlign: 'right', marginTop: 5 },
  catalog: { marginTop: 18 },
  resultsHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  resultCount: { ...textStyle.supporting, fontSize: 12 },
  search: { flexDirection: 'row', alignItems: 'center', paddingLeft: 13, paddingRight: 4, minHeight: 54, gap: 5, borderRadius: 8, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface },
  searchInput: { minWidth: 45, minHeight: 46, flex: 1, paddingHorizontal: 4, color: color.ink, fontFamily: font.body, fontSize: 15 },
  searchClear: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  searchAction: { minWidth: 55, minHeight: 44, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 6, backgroundColor: color.forest },
  searchLabel: { color: color.surface, fontFamily: font.bold, fontSize: 14 },
  filters: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  regionButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 4 },
  regionLabel: { color: color.forest, fontFamily: font.medium, fontSize: 13 },
  regionChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, paddingVertical: 10, marginTop: 4, borderTopWidth: 1, borderColor: color.line },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 24, marginTop: 17 },
  tile: { minHeight: 44, borderBottomWidth: 1, borderColor: color.line, paddingBottom: 12 },
  pressed: { opacity: 0.75 },
  tileMedia: { aspectRatio: 1.52, backgroundColor: color.leaf, borderRadius: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  tileCategory: { color: color.terracotta, fontFamily: font.bold, fontSize: 11, letterSpacing: 0.5, textTransform: 'uppercase', marginTop: 10 },
  tileName: { color: color.ink, fontFamily: font.display, fontSize: 25, lineHeight: 27, marginTop: 3 },
  tileRegion: { color: color.muted, fontFamily: font.body, fontSize: 12, marginTop: 4 },
});
