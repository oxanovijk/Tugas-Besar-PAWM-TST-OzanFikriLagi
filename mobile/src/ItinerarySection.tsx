import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { getItinerary, resolveStop } from './itineraries';
import { color, font, Icon, textStyle } from './ui';

type Day = NonNullable<ReturnType<typeof getItinerary>>['dayTrip'];

export function ChoiceButton({ label, selected, onPress, variant = 'duration' }: {
  label: string;
  selected: boolean;
  onPress: () => void;
  variant?: 'page' | 'duration';
}) {
  const pageChoice = variant === 'page';
  return (
    <Pressable
      accessibilityRole={Platform.OS === 'web' ? 'button' : 'togglebutton'}
      {...Platform.select({ web: { 'aria-pressed': selected }, default: { accessibilityState: { checked: selected } } })}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice, pageChoice ? styles.pageChoice : styles.durationChoice,
        selected && (pageChoice ? styles.pageSelected : styles.durationSelected), pressed && styles.pressed,
      ]}
    >
      <Text style={[
        styles.choiceLabel, selected && styles.selectedLabel, selected && !pageChoice && styles.durationSelectedLabel,
      ]}>{label}</Text>
    </Pressable>
  );
}

function StopRow({ stop, currentId, last }: { stop: Day['stops'][number]; currentId: string; last: boolean }) {
  const { name, activity, destinationId, period, optional } = resolveStop(stop);
  const current = destinationId === currentId;
  const linkable = destinationId && !current;
  const copy = (
    <>
      <View style={styles.stopCopy}>
        <View style={styles.stopMeta}>
          <Text style={styles.period}>{period}{optional && ' · Opsional'}</Text>
          {current && <Text style={styles.currentLabel}>Destinasi ini</Text>}
        </View>
        <Text style={styles.stopName}>{name}</Text>
        <Text style={textStyle.supporting}>{activity}</Text>
      </View>
      {linkable && <Icon name="chevron-right" size={18} />}
    </>
  );

  return (
    <View accessibilityRole="listitem" style={styles.stop}>
      <View style={styles.stopTrack} accessible={false}>
        {!last && <View style={styles.trackLine} />}
        <View style={[styles.trackDot, current && styles.currentDot]} />
      </View>
      {linkable ? (
        <Link href={{ pathname: '/destination/[id]', params: { id: destinationId } }} asChild>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={'Buka destinasi ' + name}
            style={styles.stopRow}
          >
            {copy}
          </Pressable>
        </Link>
      ) : <View style={[styles.stopRow, current && styles.currentRow]}>{copy}</View>}
    </View>
  );
}

function DayPlan({ day, index, currentId }: { day: Day; index: number; currentId: string }) {
  return (
    <View style={styles.day}>
      <View style={styles.dayHeading}>
        <Text style={styles.dayNumber}>Hari {index + 1}</Text>
        <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 4 } })} style={styles.dayTitle}>
          {day.title}
        </Text>
      </View>
      <View accessibilityRole="list">
        {day.stops.map((stop, stopIndex) => (
          <StopRow
            key={'destinationId' in stop ? stop.destinationId : stop.name}
            stop={stop}
            currentId={currentId}
            last={stopIndex === day.stops.length - 1}
          />
        ))}
      </View>
    </View>
  );
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 3 } })} style={styles.sectionTitle}>
      {children}
    </Text>
  );
}

export function ItinerarySection({ destinationId, wide, overnight, onDurationChange }: {
  destinationId: string;
  wide: boolean;
  overnight: boolean;
  onDurationChange: (overnight: boolean) => void;
}) {
  const itinerary = getItinerary(destinationId);

  if (!itinerary) {
    return (
      <View style={styles.empty}>
        <Icon name="map" size={25} />
        <View style={styles.emptyCopy}>
          <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 2 } })} style={textStyle.section}>Itinerary belum tersedia</Text>
          <Text style={textStyle.body}>Informasi untuk merencanakan kunjungan tetap bisa dilihat di Ringkasan.</Text>
        </View>
      </View>
    );
  }

  const days = overnight ? itinerary.overnight : [itinerary.dayTrip];
  return (
    <View style={styles.section}>
      <View style={[styles.intro, wide && styles.wideIntro]}>
        <View style={styles.introText}>
          <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 2 } })} style={textStyle.section}>{'Itinerary ' + itinerary.area}</Text>
          <Text style={textStyle.body}>{itinerary.summary}</Text>
        </View>
        <View {...Platform.select({ web: { role: 'group', 'aria-label': 'Durasi itinerary' } })} style={styles.choices}>
          <ChoiceButton label="1 hari" selected={!overnight} onPress={() => onDurationChange(false)} />
          <ChoiceButton label="2 hari 1 malam" selected={overnight} onPress={() => onDurationChange(true)} />
        </View>
      </View>
      <View style={[styles.groups, wide && styles.wideGroups]}>
        <View style={[styles.route, wide && styles.wideRoute]}>
          <SectionHeading>Rencana per hari</SectionHeading>
          {days.map((day, index) => <DayPlan key={day.title} day={day} index={index} currentId={destinationId} />)}
          <View style={styles.note}>
            <Icon name="info" size={18} />
            <Text style={[textStyle.supporting, styles.noteCopy]}>{itinerary.note}</Text>
          </View>
        </View>
        <View style={[styles.lodging, wide && styles.wideLodging]}>
          <SectionHeading>Penginapan sekitar</SectionHeading>
          <Text style={textStyle.supporting}>Cek harga, ketersediaan, dan pemesanan di situs penyedia.</Text>
          <View accessibilityRole="list" style={styles.stays}>
            {itinerary.stays.map(({ name, area, provider, href }, index) => (
              <View key={href} accessibilityRole="listitem" style={[styles.stay, index > 0 && styles.stayDivider]}>
                <Text style={styles.stayName}>{name}</Text>
                <Text style={textStyle.supporting}>{area}</Text>
                <Link
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  accessibilityLabel={'Cek ' + name + ' di ' + provider}
                  style={styles.stayLink}
                >
                  {'Buka di ' + provider + '  '}
                  <Icon name="external-link" size={14} />
                </Link>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 24, paddingTop: 24 },
  intro: { gap: 12 },
  wideIntro: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 20 },
  introText: { gap: 4, flexShrink: 1, maxWidth: 620 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choice: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 9, minHeight: 46 },
  pageChoice: { borderBottomWidth: 3, borderBottomColor: 'transparent', flexGrow: 1, flexBasis: 0, minWidth: 86 },
  pageSelected: { borderBottomColor: color.forest, backgroundColor: color.leaf },
  durationChoice: { borderRadius: 7, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface },
  durationSelected: { backgroundColor: color.forest, borderColor: color.forest },
  choiceLabel: { color: color.muted, fontFamily: font.bold, fontSize: 14, textAlign: 'center' },
  selectedLabel: { color: color.forest },
  durationSelectedLabel: { color: color.surface },
  pressed: { opacity: 0.72 },
  groups: { gap: 28 },
  wideGroups: { flexDirection: 'row', alignItems: 'flex-start', gap: 30 },
  route: { gap: 12 },
  wideRoute: { flex: 1, minWidth: 0 },
  sectionTitle: { color: color.ink, fontFamily: font.display, fontSize: 27 },
  day: { borderTopWidth: 1, borderTopColor: color.line },
  dayHeading: { flexDirection: 'row', alignItems: 'baseline', columnGap: 12, rowGap: 2, flexWrap: 'wrap', paddingVertical: 12 },
  dayNumber: { color: color.terracotta, fontFamily: font.bold, fontSize: 13, flexShrink: 0 },
  dayTitle: { color: color.ink, fontFamily: font.bold, fontSize: 16, flexShrink: 1 },
  stop: { flexDirection: 'row' },
  stopTrack: { width: 20, alignItems: 'center' },
  trackLine: { position: 'absolute', top: 18, bottom: -18, width: 1, backgroundColor: color.line },
  trackDot: { marginTop: 15, width: 8, height: 8, borderRadius: 4, backgroundColor: color.surface, borderColor: color.forest, borderWidth: 1 },
  currentDot: { backgroundColor: color.forest },
  stopRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingTop: 8, paddingBottom: 12, paddingHorizontal: 9, borderRadius: 5 },
  currentRow: { backgroundColor: color.leaf },
  stopCopy: { flex: 1, minWidth: 0, gap: 2 },
  stopMeta: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 9 },
  period: { color: color.muted, fontFamily: font.medium, fontSize: 13, lineHeight: 20 },
  stopName: { color: color.ink, fontFamily: font.bold, fontSize: 16, lineHeight: 22 },
  currentLabel: { color: color.forest, fontFamily: font.bold, fontSize: 12, lineHeight: 18 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderLeftWidth: 2, borderLeftColor: color.terracotta, backgroundColor: color.surface, padding: 12 },
  noteCopy: { color: color.ink, flex: 1 },
  lodging: { gap: 6, borderWidth: 1, borderColor: color.line, borderRadius: 8, backgroundColor: color.surface, padding: 16 },
  wideLodging: { width: '34%', maxWidth: 330 },
  stays: { marginTop: 6, borderTopWidth: 1, borderTopColor: color.line },
  stay: { paddingTop: 12, gap: 2 },
  stayDivider: { borderTopWidth: 1, borderTopColor: color.line },
  stayName: { color: color.ink, fontFamily: font.bold, fontSize: 16, lineHeight: 22 },
  stayLink: { color: color.forest, fontFamily: font.bold, fontSize: 14, lineHeight: 44, alignSelf: 'flex-start', textDecorationLine: 'underline' },
  empty: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: 22, paddingHorizontal: 16, marginTop: 24, borderWidth: 1, borderColor: color.line, borderRadius: 8, backgroundColor: color.surface },
  emptyCopy: { flex: 1, gap: 5 },
});
