import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { useAccount } from '../src/AccountProvider';
import { ApiError, InsecureAuthOriginError } from '../src/ApiService';
import { registrationPasswordHint, validateLogin, validateRegistration } from '../src/loginValidation';
import { SessionStorageError } from '../src/sessionService';
import { BackButton, Brand, Button, color, font, Icon, Loading, Page, textStyle } from '../src/ui';

function describeError(error: unknown, registering: boolean) {
  if (error instanceof InsecureAuthOriginError || error instanceof SessionStorageError) return error.message;
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Email atau kata sandi salah.';
    if (error.status === 409) return 'Email atau username sudah digunakan. Gunakan data lain, atau masuk jika sudah punya akun.';
    if (error.status === 422) return 'Periksa kembali data yang Anda masukkan.';
    if (error.status === 429) return error.retryAfter
      ? 'Terlalu banyak percobaan. Coba lagi dalam ' + error.retryAfter + ' detik.'
      : 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.';
  }
  return registering ? 'Pendaftaran belum berhasil. Periksa koneksi, lalu coba lagi.' : 'Belum bisa masuk. Periksa koneksi, lalu coba lagi.';
}

function AuthField({ label, error, hint, secret, ...input }: TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  secret?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={textStyle.label}>{label}</Text>
      <View style={[styles.fieldBox, focused && styles.focused, error && styles.invalid]}>
        <TextInput
          {...input}
          accessibilityLabel={label}
          {...Platform.select({ web: { 'aria-invalid': !!error } })}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={secret && !visible}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectionColor={color.forest}
          style={styles.input}
        />
        {secret && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            disabled={input.editable === false}
            onPress={() => setVisible((previous) => !previous)}
            style={({ pressed }) => [styles.eye, pressed && styles.pressed]}
          >
            <Icon name={visible ? 'eye-off' : 'eye'} size={19} />
          </Pressable>
        )}
      </View>
      {!!error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
      {!error && !!hint && <Text style={textStyle.supporting}>{hint}</Text>}
    </View>
  );
}

function AuthForm({ registering, bookmarkId, onSwitch }: {
  registering: boolean;
  bookmarkId?: string;
  onSwitch: () => void;
}) {
  const { authPending, session, register, signIn } = useAccount();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [notice, setNotice] = useState('');
  const validation = registering ? validateRegistration(username, email, password) : validateLogin(email, password);
  const errors = attempted ? validation : undefined;

  async function submit() {
    if (authPending) return;
    setAttempted(true);
    setNotice('');
    if (Object.keys(validation).length > 0) return;
    Keyboard.dismiss();
    try {
      if (registering) await register({ username, email, password }, bookmarkId);
      else await signIn(email, password, bookmarkId);
    } catch (error) {
      setNotice(describeError(error, registering));
    }
  }

  return (
    <>
      <View style={styles.form}>
        {registering && (
          <AuthField
            label="Username" error={errors?.username}
            autoComplete="username" maxLength={32} value={username} editable={!authPending}
            onChangeText={(value) => { setUsername(value); setNotice(''); }}
          />
        )}
        <AuthField
          label="Email" error={errors?.email} autoComplete="email" keyboardType="email-address"
          value={email} editable={!authPending}
          onChangeText={(value) => { setEmail(value); setNotice(''); }}
        />
        <AuthField
          label="Kata sandi" error={errors?.password} hint={registering ? registrationPasswordHint : undefined}
          secret autoComplete={registering ? 'new-password' : 'current-password'} returnKeyType="go"
          value={password} editable={!authPending} onSubmitEditing={() => { void submit(); }}
          onChangeText={(value) => { setPassword(value); setNotice(''); }}
        />
        {!!notice && <Text accessibilityRole="alert" style={styles.error}>{notice}</Text>}
        {!notice && !registering && session.status === 'signedOut' && !!session.message && (
          <Text style={textStyle.supporting}>{session.message}</Text>
        )}
        <Button icon="arrow-right" pending={authPending} onPress={() => { void submit(); }}>
          {registering ? (authPending ? 'Mendaftar…' : 'Daftar') : (authPending ? 'Sedang masuk…' : 'Masuk')}
        </Button>
      </View>
      <View style={styles.switchRow}>
        <Text style={textStyle.supporting}>{registering ? 'Sudah punya akun?' : 'Belum punya akun?'}</Text>
        <Button variant="plain" disabled={authPending} onPress={onSwitch}>{registering ? 'Masuk' : 'Daftar'}</Button>
      </View>
    </>
  );
}

export default function AuthScreen() {
  const router = useRouter();
  const { mode, from, destination, lihat, durasi } = useLocalSearchParams<{
    mode?: string; from?: string; destination?: string; lihat?: string; durasi?: string;
  }>();
  const { session, authPending } = useAccount();
  const registering = mode === 'daftar';
  const bookmarkId = from === 'destination' && typeof destination === 'string' && /^[a-z0-9-]+$/.test(destination)
    ? destination : undefined;

  useFocusEffect(useCallback(() => {
    if (session.status !== 'signedIn') return;
    if (from === 'profile') router.dismissTo('/account');
    else if (bookmarkId) {
      router.dismissTo({ pathname: '/destination/[id]', params: { id: bookmarkId, ...(lihat && { lihat }), ...(durasi && { durasi }) } });
    } else if (from === 'welcome') router.dismissTo('/welcome');
    else router.replace('/');
  }, [session.status, router, from, bookmarkId, lihat, durasi]));

  return (
    <Page bottomSafe>
      <BackButton onPress={() => {
        if (!authPending) router.canGoBack() ? router.back() : router.replace('/welcome');
      }} />
      <View style={styles.sheet}>
        <Brand />
        <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 1 } })} style={textStyle.title}>
          {registering ? 'Buat akun' : 'Masuk ke akun'}
        </Text>
        <Text style={textStyle.supporting}>{bookmarkId
          ? 'Destinasi ini akan ditambahkan ke bookmark setelah Anda masuk.'
          : 'Simpan destinasi untuk kunjungan berikutnya.'}</Text>
        {session.status === 'checking' || session.status === 'signedIn' ? <Loading message="Memeriksa sesi…" /> : (
          <AuthForm
            key={registering ? 'daftar' : 'masuk'} registering={registering} bookmarkId={bookmarkId}
            onSwitch={() => router.setParams({ mode: registering ? 'masuk' : 'daftar' })}
          />
        )}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  sheet: { width: '100%', maxWidth: 410, alignSelf: 'center', gap: 6, paddingTop: 10 },
  form: { gap: 15, marginTop: 18, borderTopWidth: 1, borderTopColor: color.line, paddingTop: 19 },
  field: { gap: 5 },
  fieldBox: { borderWidth: 1, borderColor: color.line, borderRadius: 8, backgroundColor: color.surface, flexDirection: 'row', alignItems: 'center' },
  focused: { borderColor: color.forest },
  invalid: { borderColor: color.error },
  input: { minHeight: 52, flex: 1, minWidth: 0, paddingHorizontal: 13, paddingVertical: 10, color: color.ink, fontFamily: font.body, fontSize: 16 },
  eye: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.72 },
  error: { color: color.error, fontFamily: font.medium, fontSize: 14, lineHeight: 20 },
  switchRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', marginTop: 5 },
});
