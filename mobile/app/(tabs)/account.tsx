import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useAccount } from '../../src/AccountProvider';
import type { Account, Destination } from '../../src/ApiService';
import { Brand, Button, color, DestinationRow, Feedback, font, Icon, Loading, Page, textStyle } from '../../src/ui';

function SignedInProfile({ user }: { user: Account }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { authPending, bookmarks, signOut } = useAccount();
  const [logoutError, setLogoutError] = useState('');
  const [bookmarkError, setBookmarkError] = useState('');
  const wide = width >= 850;

  async function remove(item: Destination) {
    setBookmarkError('');
    try {
      await bookmarks.setSaved(item, false);
    } catch {
      setBookmarkError('Bookmark ' + item.name + ' belum bisa dihapus. Coba lagi.');
    }
  }

  async function logout() {
    setLogoutError('');
    try {
      await signOut();
    } catch {
      setLogoutError('Sesi belum bisa dihapus dari perangkat. Coba lagi.');
    }
  }

  return (
    <View style={[styles.groups, wide && styles.groupsWide]}>
      <View style={[styles.identity, wide && styles.identityWide]}>
        <View style={styles.identityField}>
          <Text style={styles.fieldLabel}>Username</Text>
          <Text selectable style={styles.username}>{user.username ?? user.email.split('@')[0]}</Text>
        </View>
        <View style={styles.identityField}>
          <Text style={styles.fieldLabel}>Email</Text>
          <Text selectable style={textStyle.body}>{user.email}</Text>
        </View>
        {!!logoutError && <Text accessibilityRole="alert" style={styles.error}>{logoutError}</Text>}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={authPending ? 'Sedang keluar' : 'Keluar'}
          accessibilityState={{ busy: authPending, disabled: authPending }}
          disabled={authPending}
          onPress={() => { void logout(); }}
          style={({ pressed }) => [styles.logout, pressed && styles.pressed]}
        >
          <Text style={styles.logoutLabel}>{authPending ? 'Sedang keluar…' : 'Keluar'}</Text>
          <Icon name="log-out" size={17} tint={color.error} />
        </Pressable>
      </View>
      <View style={[styles.saved, wide && styles.savedWide]}>
        <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 2 } })} style={textStyle.section}>Bookmark</Text>
        {!!bookmarkError && <Text accessibilityRole="alert" style={styles.error}>{bookmarkError}</Text>}
        {bookmarks.status === 'loading' && <Loading message="Memuat bookmark…" />}
        {bookmarks.status === 'error' && (
          <Feedback title="Bookmark belum bisa dimuat" description="Periksa koneksi, lalu coba lagi." action="Coba lagi" onPress={bookmarks.retry} />
        )}
        {bookmarks.status === 'ready' && (bookmarks.items.length > 0 ? (
          <View accessibilityRole="list">
            {bookmarks.items.map((item) => {
              const removing = bookmarks.isPending(item.id);
              return (
                <View key={item.id} accessibilityRole="listitem" style={styles.bookmarkRow}>
                  <View style={styles.place}>
                    <DestinationRow item={item} onPress={() => router.push({ pathname: '/destination/[id]', params: { id: item.id } })} />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={'Hapus bookmark ' + item.name}
                    accessibilityState={{ disabled: removing || authPending, busy: removing }}
                    disabled={removing || authPending}
                    onPress={() => { void remove(item); }}
                    style={({ pressed }) => [styles.remove, (pressed || removing) && styles.pressed]}
                  >
                    <Icon name={removing ? 'clock' : 'trash-2'} size={18} tint={color.muted} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.empty}>
            <Icon name="bookmark" size={25} />
            <Text style={styles.emptyTitle}>Belum ada bookmark</Text>
            <Text style={textStyle.supporting}>Pilih Simpan di halaman destinasi untuk menambahkannya ke profil.</Text>
            <View style={styles.explore}>
              <Button variant="outline" onPress={() => router.navigate('/')}>Jelajahi destinasi</Button>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function AccountScreen() {
  const router = useRouter();
  const { session, retrySession } = useAccount();
  const { width } = useWindowDimensions();

  return (
    <Page wide={width >= 850}>
      <Brand />
      <View style={styles.main}>
        <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 1 } })} style={textStyle.title}>Profil saya</Text>
        {session.status === 'signedIn' ? <SignedInProfile key={session.user.id} user={session.user} /> : (
          <View style={styles.guest}>
            {session.status === 'checking' ? <Loading message="Memeriksa sesi…" /> : (
              <>
                {session.status === 'restoreError' && (
                  <Feedback title="Sesi belum bisa diperiksa" description="Periksa koneksi jika Anda sudah masuk." action="Periksa lagi" onPress={retrySession} />
                )}
                {session.status === 'signedOut' && !!session.message && <Text style={textStyle.supporting}>{session.message}</Text>}
                <Text style={textStyle.body}>Masuk atau daftar untuk menyimpan destinasi ke profil.</Text>
                <View style={styles.actions}>
                  <Button icon="arrow-right" onPress={() => router.push({ pathname: '/auth', params: { mode: 'masuk', from: 'profile' } })}>Masuk</Button>
                  <Button variant="outline" onPress={() => router.push({ pathname: '/auth', params: { mode: 'daftar', from: 'profile' } })}>Daftar</Button>
                </View>
              </>
            )}
          </View>
        )}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  main: { marginTop: 14, gap: 18 },
  groups: { gap: 27 },
  groupsWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 34 },
  identity: { padding: 17, gap: 14, borderWidth: 1, borderColor: color.line, borderRadius: 8, backgroundColor: color.surface, minWidth: 0 },
  identityWide: { width: '34%' },
  identityField: { gap: 1 },
  fieldLabel: { ...textStyle.supporting, fontSize: 13 },
  username: { color: color.ink, fontFamily: font.bold, fontSize: 20, lineHeight: 27 },
  logout: { minHeight: 45, borderTopWidth: 1, borderTopColor: color.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  logoutLabel: { color: color.error, fontFamily: font.bold, fontSize: 15 },
  pressed: { opacity: 0.65 },
  error: { color: color.error, fontFamily: font.medium, lineHeight: 21, fontSize: 14 },
  saved: { gap: 10, minWidth: 0 },
  savedWide: { flex: 1 },
  empty: { gap: 7, paddingVertical: 19, paddingHorizontal: 16, backgroundColor: color.leaf, borderRadius: 8 },
  emptyTitle: { color: color.ink, fontFamily: font.bold, fontSize: 16, lineHeight: 22 },
  explore: { alignSelf: 'flex-start', marginTop: 6 },
  bookmarkRow: { flexDirection: 'row', alignItems: 'center' },
  place: { flex: 1, minWidth: 0 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  guest: { gap: 12, maxWidth: 460 },
  actions: { gap: 8, maxWidth: 370 },
});
