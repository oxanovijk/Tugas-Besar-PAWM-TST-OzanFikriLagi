import { Feather } from '@expo/vector-icons';
import type { ComponentProps, PropsWithChildren } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, type Destination, type Story } from './ApiService';
import { getDestinationPhoto } from './destinationPhotos';

export const color = {
  paper: '#F8F5ED',
  surface: '#FFFCF6',
  ink: '#172F27',
  forest: '#1A4437',
  leaf: '#DCE8D8',
  muted: '#526358',
  line: '#DBDED0',
  gold: '#F7C877',
  paleGold: '#F5E3BA',
  brown: '#745025',
  terracotta: '#91462F',
  error: '#982D27',
};

export const font = {
  display: 'JejakDisplay',
  body: 'JejakBody',
  medium: 'JejakMedium',
  bold: 'JejakBold',
};

type IconName = ComponentProps<typeof Feather>['name'];

export function Icon({ name, size = 21, tint = color.forest }: {
  name: IconName;
  size?: number;
  tint?: string;
}) {
  return <Feather name={name} size={size} color={tint} />;
}

export function Page({ children, bottomSafe = false, wide = false }: PropsWithChildren<{
  bottomSafe?: boolean;
  wide?: boolean;
}>) {
  const edges = bottomSafe
    ? ['top', 'left', 'right', 'bottom'] as const
    : ['top', 'left', 'right'] as const;

  return (
    <SafeAreaView edges={edges} style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.page, wide && styles.widePage]}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function Brand() {
  return (
    <View style={styles.brand}>
      <Icon name="compass" size={23} />
      <Text style={styles.brandName}>JejakNusantara</Text>
    </View>
  );
}

export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={onPress} style={styles.back}>
      <Icon name="arrow-left" size={19} />
      <Text style={styles.backText}>Kembali</Text>
    </Pressable>
  );
}

export function Button({ children, onPress, icon, pending = false, disabled = false, variant = 'primary' }: {
  children: string;
  onPress: () => void;
  icon?: IconName;
  pending?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'outline' | 'plain';
}) {
  const accent = variant === 'primary' ? color.surface : color.forest;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={children}
      accessibilityState={{ busy: pending, disabled: pending || disabled }}
      disabled={pending || disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, variant === 'outline' && styles.outlineButton, variant === 'plain' && styles.plainButton, (pressed || pending || disabled) && styles.pressed]}
    >
      <Text style={[styles.buttonText, { color: accent }]}>{children}</Text>
      {pending ? <ActivityIndicator size="small" color={accent} />
        : icon && <Icon name={icon} size={17} tint={accent} />}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function Loading({ message = 'Memuat JejakNusantara…' }: { message?: string }) {
  return (
    <View style={styles.feedback} accessibilityLiveRegion="polite">
      <ActivityIndicator color={color.forest} size="small" />
      <Text style={styles.feedbackText}>{message}</Text>
    </View>
  );
}

export function Feedback({ title, description, action, onPress }: {
  title: string;
  description: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <View style={styles.feedback} accessibilityLiveRegion="polite">
      <Text accessibilityRole="header" style={styles.feedbackTitle}>{title}</Text>
      <Text style={styles.feedbackText}>{description}</Text>
      {action && onPress && <Button onPress={onPress}>{action}</Button>}
    </View>
  );
}

export function LoadError({ error, retry, onBack, missingTitle }: {
  error: unknown;
  retry: () => void;
  onBack?: () => void;
  missingTitle?: string;
}) {
  if (error instanceof ApiError && error.status === 404 && onBack && missingTitle) {
    return <Feedback title={missingTitle} description="Konten ini mungkin sudah dipindahkan." action="Kembali" onPress={onBack} />;
  }
  const description = error instanceof ApiError && error.status === 429
    ? 'Tunggu sebentar, lalu coba lagi.'
    : 'Periksa koneksi Anda, lalu coba lagi.';
  return <Feedback title="Katalog belum bisa dimuat" description={description} action="Coba lagi" onPress={retry} />;
}

export function DestinationRow({ item, onPress }: { item: Destination; onPress: () => void }) {
  const photo = getDestinationPhoto(item.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'Buka destinasi ' + item.name}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.thumbnail}>
        {photo
          ? <Image source={photo.source} accessible={false} style={styles.thumbnailImage} resizeMode="cover" />
          : <Icon name="map-pin" size={20} tint={color.muted} />}
      </View>
      <View style={styles.rowContent}>
        <Text style={styles.rowMeta}>{item.category + ' · ' + item.region}</Text>
        <Text style={styles.rowTitle}>{item.name}</Text>
      </View>
      <Icon name="chevron-right" size={20} />
    </Pressable>
  );
}

export function StoryRow({ item, onPress }: { item: Story; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'Baca cerita ' + item.title}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.storyIcon}><Icon name="book-open" tint={color.terracotta} /></View>
      <View style={styles.rowContent}>
        <Text style={styles.rowMeta}>{item.category}</Text>
        <Text style={styles.rowTitle}>{item.title}</Text>
      </View>
      <Icon name="arrow-up-right" size={19} />
    </Pressable>
  );
}

export const textStyle = StyleSheet.create({
  title: { color: color.ink, fontFamily: font.display, fontSize: 47, letterSpacing: -0.6 },
  section: { color: color.ink, fontFamily: font.display, fontSize: 32 },
  body: { color: color.ink, fontFamily: font.body, fontSize: 16, lineHeight: 26 },
  supporting: { color: color.muted, fontFamily: font.body, fontSize: 14, lineHeight: 21 },
  label: { color: color.ink, fontFamily: font.medium, fontSize: 15 },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.paper },
  scroll: { flexGrow: 1 },
  page: { width: '100%', maxWidth: 728, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 32 },
  widePage: { maxWidth: 1060 },
  brand: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandName: { color: color.ink, fontFamily: font.display, fontSize: 26, letterSpacing: -0.45 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, minHeight: 44, paddingRight: 12 },
  backText: { color: color.forest, fontFamily: font.medium, fontSize: 15 },
  button: { minHeight: 48, borderRadius: 12, backgroundColor: color.forest, paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center' },
  outlineButton: { borderWidth: 1, borderColor: color.forest, backgroundColor: 'transparent' },
  plainButton: { backgroundColor: 'transparent' },
  buttonText: { fontFamily: font.bold, fontSize: 15, flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.78 },
  chip: { minHeight: 44, paddingVertical: 9, paddingHorizontal: 15, borderColor: color.line, borderWidth: 1, borderRadius: 24, justifyContent: 'center', backgroundColor: color.surface },
  chipSelected: { backgroundColor: color.forest, borderColor: color.forest },
  chipText: { color: color.forest, fontFamily: font.medium, fontSize: 14 },
  chipTextSelected: { color: color.surface },
  feedback: { paddingHorizontal: 18, paddingVertical: 25, alignItems: 'center', gap: 10 },
  feedbackTitle: { color: color.ink, fontFamily: font.bold, fontSize: 17, textAlign: 'center' },
  feedbackText: { color: color.muted, fontFamily: font.body, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  row: { borderTopColor: color.line, borderTopWidth: 1, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 73 },
  rowPressed: { opacity: 0.72 },
  thumbnail: { width: 82, height: 58, borderRadius: 6, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: color.leaf },
  thumbnailImage: { width: '100%', height: '100%' },
  storyIcon: { width: 36, height: 48, alignItems: 'center', justifyContent: 'center' },
  rowContent: { flex: 1 },
  rowMeta: { color: color.muted, fontFamily: font.medium, fontSize: 12 },
  rowTitle: { color: color.ink, fontFamily: font.display, fontSize: 25, marginTop: 2 },
});
