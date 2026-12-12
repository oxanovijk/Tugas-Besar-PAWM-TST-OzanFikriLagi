import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { color, font, textStyle } from './ui';

export function DetailIntro({ title, meta, story = false }: {
  title: string;
  meta: string;
  story?: boolean;
}) {
  return (
    <View style={[styles.intro, story && styles.story]}>
      <Text style={styles.meta}>{meta}</Text>
      <Text accessibilityRole="header" style={textStyle.title}>{title}</Text>
    </View>
  );
}

export function DetailSection({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[textStyle.section, styles.sectionTitle]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: 12, gap: 3 },
  story: { paddingBottom: 19, borderBottomWidth: 1, borderBottomColor: color.line },
  meta: { color: color.terracotta, fontFamily: font.bold, fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.6 },
  section: { marginTop: 25 },
  sectionTitle: { marginBottom: 6 },
});
