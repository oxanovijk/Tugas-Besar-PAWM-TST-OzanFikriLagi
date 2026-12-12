import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAccount } from './AccountProvider';
import { ApiError, type Destination } from './ApiService';
import { color, font, Icon } from './ui';

export function DestinationBookmark({ destination }: { destination: Destination }) {
  const router = useRouter();
  const { lihat, durasi } = useLocalSearchParams<{ lihat?: string; durasi?: string }>();
  const { session, authPending, bookmarks, bookmarkAfterAuthError } = useAccount();
  const [notice, setNotice] = useState('');
  const signedIn = session.status === 'signedIn';
  const loading = session.status === 'checking' || (signedIn && bookmarks.status === 'loading');
  const saving = signedIn && bookmarks.isPending(destination.id);
  const canToggle = signedIn && bookmarks.status === 'ready';
  const saved = canToggle && bookmarks.items.some(({ id }) => id === destination.id);
  const retry = signedIn && bookmarks.status === 'error';
  const recovery = signedIn && !loading && !saved && bookmarkAfterAuthError?.destinationId === destination.id
    ? bookmarkAfterAuthError.message : undefined;

  async function toggle() {
    setNotice('');
    if (!signedIn) {
      router.push({ pathname: '/auth', params: {
        mode: 'masuk', from: 'destination', destination: destination.id,
        ...(lihat && { lihat }), ...(durasi && { durasi }),
      } });
      return;
    }
    if (retry) {
      bookmarks.retry();
      return;
    }
    try {
      await bookmarks.setSaved(destination, !saved);
    } catch (error) {
      setNotice(error instanceof ApiError && error.status === 404
        ? 'Destinasi ini sudah tidak tersedia.'
        : 'Bookmark belum bisa diperbarui. Coba lagi.');
    }
  }

  const label = retry ? 'Muat ulang bookmark' : saved ? 'Hapus bookmark' : signedIn ? 'Simpan destinasi' : 'Masuk untuk menyimpan destinasi';
  const disabled = loading || saving || authPending;

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole={canToggle && Platform.OS !== 'web' ? 'togglebutton' : 'button'}
        accessibilityLabel={label}
        accessibilityState={{ disabled, busy: loading || saving, ...(canToggle && Platform.OS !== 'web' && { checked: saved }) }}
        {...Platform.select({ web: { 'aria-pressed': canToggle ? saved : undefined } })}
        disabled={disabled}
        onPress={() => { void toggle(); }}
        style={({ pressed }) => [styles.control, saved && styles.saved, pressed && styles.pressed]}
      >
        {loading || saving ? <ActivityIndicator size="small" color={color.forest} /> : <Icon name={retry ? 'refresh-cw' : saved ? 'check' : 'bookmark'} size={17} />}
        <Text style={styles.label}>{retry ? 'Muat ulang bookmark' : saved ? 'Tersimpan' : 'Simpan'}</Text>
      </Pressable>
      {!!(notice || recovery) && <Text accessibilityRole="alert" style={styles.notice}>{notice || recovery}</Text>}
      {retry && <Text style={styles.notice}>Status bookmark belum bisa dimuat.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start', marginTop: 7, gap: 5 },
  control: { alignSelf: 'flex-start', minHeight: 44, paddingVertical: 8, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 8, borderWidth: 1, borderColor: color.forest, backgroundColor: color.surface },
  saved: { backgroundColor: color.leaf },
  pressed: { opacity: 0.7 },
  label: { color: color.forest, fontFamily: font.bold, fontSize: 14, flexShrink: 1 },
  notice: { color: color.error, fontFamily: font.medium, fontSize: 13, lineHeight: 19 },
});
