import { useCallback, useState, type ComponentProps, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { ApiError } from './ApiService';
import { Button, color, font, Icon, Loading, textStyle } from './ui';
import { useResource } from './useResource';
import {
  getVisitContext, visitApiOrigin,
  type CrowdLevel, type VisitContext, type VisitFeed, type VisitSection, type WeatherInfo,
} from './visitApi';

type IconName = ComponentProps<typeof Icon>['name'];

function ContextHeading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 3 } })} style={styles.cardTitle}>
      {children}
    </Text>
  );
}

const CROWD_BADGE: Record<CrowdLevel, { label: string; bg: string; fg: string; border: string }> = {
  low: { label: 'Sepi', bg: color.leaf, fg: color.forest, border: '#B9D1B3' },
  moderate: { label: 'Sedang', bg: color.paleGold, fg: color.brown, border: '#E4C98B' },
  high: { label: 'Ramai', bg: '#F7DFC7', fg: color.terracotta, border: '#E5B48C' },
  very_high: { label: 'Sangat Ramai', bg: '#FADBD8', fg: color.error, border: '#E7A6A0' },
};

function weatherIconName(weather: WeatherInfo): IconName {
  const code = weather.weather_code;
  if (code >= 200 && code < 300) return 'cloud-lightning';
  if (code >= 300 && code < 400) return 'cloud-drizzle';
  if (code >= 500 && code < 600) return 'cloud-rain';
  if (code >= 700 && code < 800) return 'wind';
  if (code === 800) return weather.icon.endsWith('n') ? 'moon' : 'sun';
  return 'cloud';
}

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

function WeatherAndCrowdCard({ weather, crowdLevel, bestVisitTime }: {
  weather?: WeatherInfo;
  crowdLevel?: CrowdLevel;
  bestVisitTime?: string;
}) {
  if (!weather && !crowdLevel) return null;
  const badge = crowdLevel ? CROWD_BADGE[crowdLevel] : null;

  return (
    <View style={styles.card}>
      <View style={styles.cardHeaderRow}>
        <View style={styles.headerTextGroup}>
          <ContextHeading>Cuaca dan keramaian</ContextHeading>
          {weather && (
            <Text style={textStyle.supporting}>
              {weather.source === 'openweathermap' ? 'OpenWeatherMap' : 'Estimasi cuaca lokal'}
            </Text>
          )}
        </View>
        {badge && (
          <View
            accessibilityLabel={'Tingkat keramaian ' + badge.label}
            style={[styles.badge, { backgroundColor: badge.bg, borderColor: badge.border }]}
          >
            <Text style={[styles.badgeText, { color: badge.fg }]}>{badge.label}</Text>
          </View>
        )}
      </View>

      {weather && (
        <View style={styles.weatherRow}>
          <View style={styles.weatherIconBox}>
            <Icon name={weatherIconName(weather)} size={24} tint={color.forest} />
          </View>
          <View style={styles.weatherInfo}>
            <Text style={styles.tempText}>
              {Math.round(weather.temperature_c)}°C · {capitalize(weather.description)}
            </Text>
            <Text style={textStyle.supporting}>
              {[
                weather.feels_like_c != null ? `Terasa ${Math.round(weather.feels_like_c)}°C` : null,
                weather.humidity != null ? `Kelembapan ${weather.humidity}%` : null,
                weather.wind_speed_ms != null ? `Angin ${weather.wind_speed_ms} m/s` : null,
              ].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>
      )}

      {bestVisitTime && (
        <View style={styles.tipRow}>
          <Icon name="clock" size={15} tint={color.muted} />
          <Text style={[textStyle.supporting, styles.tipText]}>
            Waktu terbaik: {bestVisitTime}
          </Text>
        </View>
      )}
    </View>
  );
}

function WarningBanner({ warnings }: { warnings?: string[] }) {
  if (!warnings || warnings.length === 0) return null;
  return (
    <View accessibilityRole="alert" style={styles.warningBanner}>
      <View style={styles.warningHeader}>
        <Icon name="alert-triangle" size={17} tint={color.terracotta} />
        <Text style={styles.warningTitle}>Peringatan Sebelum Berkunjung</Text>
      </View>
      {warnings.map((warning, index) => (
        <Text key={index} style={styles.warningItem}>• {warning}</Text>
      ))}
    </View>
  );
}

function PartnerCard<T>({ id, section, title, source, initial, select, empty, wide, render }: {
  id: string;
  section: VisitSection;
  title: string;
  source: string;
  initial: VisitFeed<T>;
  select: (context: VisitContext) => VisitFeed<T> | undefined;
  empty: string;
  wide: boolean;
  render: (item: T) => ReactNode;
}) {
  const [hasRetried, setHasRetried] = useState(false);
  const load = useCallback((signal: AbortSignal) => getVisitContext(id, signal, section), [id, section]);
  const { state, retry } = useResource(hasRetried ? load : null);
  const loading = hasRetried && state.status === 'loading';
  const feed = hasRetried
    ? state.status === 'ready' ? select(state.data) : undefined
    : initial;
  const retryCard = () => {
    setHasRetried(true);
    retry();
  };
  const canRetry = !loading && (!feed || feed.status === 'unavailable' || feed.status === 'stale');

  return (
    <View style={[styles.card, wide && styles.wideFeedCard]}>
      <ContextHeading>{title}</ContextHeading>
      <Text style={textStyle.supporting}>{source}</Text>
      {loading && <Loading message={'Memuat data ' + source + '…'} />}
      {feed?.status === 'empty' && <Text style={textStyle.body}>{empty}</Text>}
      {feed?.status === 'stale' && (
        <Text style={textStyle.supporting}>
          {feed.fetched_at
            ? 'Data tersimpan per ' + new Date(feed.fetched_at).toLocaleString('id-ID') + '.'
            : 'Menampilkan data tersimpan.'}
          {' Kondisi terbaru belum tersedia.'}
        </Text>
      )}
      {canRetry && feed?.status !== 'stale' && (
        <Text style={textStyle.body}>Data {source} belum tersedia.</Text>
      )}
      {feed?.items.slice(0, 3).map(render)}
      {canRetry && <Button onPress={retryCard}>{'Coba lagi ' + source}</Button>}
    </View>
  );
}

export function VisitContextSection({ destinationId, wide }: { destinationId: string; wide: boolean }) {
  const load = useCallback((signal: AbortSignal) => getVisitContext(destinationId, signal), [destinationId]);
  const { state, retry } = useResource(visitApiOrigin ? load : null);

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" {...Platform.select({ web: { 'aria-level': 2 } })} style={textStyle.section}>Kondisi kunjungan</Text>
      {!visitApiOrigin ? <Text style={textStyle.supporting}>Informasi mitra belum tersedia di build ini.</Text>
        : state.status === 'loading' ? <Loading message="Memuat informasi dari mitra…" />
        : state.status === 'error' ? (
          state.error instanceof ApiError && state.error.status === 404
            ? <Text style={textStyle.supporting}>Destinasi ini belum tercakup oleh data mitra.</Text>
            : <View style={styles.card}>
                <Text style={textStyle.body}>Informasi mitra belum bisa dimuat.</Text>
                <Button onPress={retry}>Coba lagi informasi mitra</Button>
              </View>
        ) : (
          <>
            <Text style={textStyle.supporting}>{state.data.scope}</Text>
            {state.data.demo && (
              <Text style={textStyle.supporting}>Destinasi ini memakai lokasi rekaan untuk demonstrasi alur integrasi.</Text>
            )}
            <WarningBanner warnings={state.data.warnings} />
            <WeatherAndCrowdCard
              weather={state.data.weather}
              crowdLevel={state.data.crowd_level}
              bestVisitTime={state.data.best_visit_time}
            />
            {(state.data.hazards || state.data.facilities) && (
              <View style={[styles.feeds, wide && styles.wideFeeds]}>
                {state.data.hazards && (
                  <PartnerCard
                    id={destinationId}
                    section="hazards"
                    title="Kondisi jalan sekitar"
                    source="LintasSiaga"
                    initial={state.data.hazards}
                    select={(context) => context.hazards}
                    empty="Belum ada titik rawan yang tercatat di area ini."
                    wide={wide}
                    render={(hazard) => (
                      <View key={hazard.id} style={styles.row}>
                        <Text style={textStyle.body}>{hazard.incident_type.replaceAll('_', ' ')}</Text>
                        <Text style={textStyle.supporting}>{hazard.status} · Keparahan {hazard.severity}/5</Text>
                        <Text style={textStyle.supporting}>
                          {hazard.last_report_at
                            ? 'Laporan terakhir · ' + new Date(hazard.last_report_at).toLocaleString('id-ID')
                            : 'Waktu laporan terakhir belum tersedia.'}
                        </Text>
                      </View>
                    )}
                  />
                )}
                {state.data.facilities && (
                  <PartnerCard
                    id={destinationId}
                    section="facilities"
                    title="Fasilitas kesehatan"
                    source="SetaraSehat"
                    initial={state.data.facilities}
                    select={(context) => context.facilities}
                    empty="Belum ada fasilitas kesehatan terdaftar di area ini."
                    wide={wide}
                    render={(facility) => (
                      <View key={facility.id} style={styles.row}>
                        <Text style={textStyle.body}>{facility.name}</Text>
                        <Text style={textStyle.supporting}>
                          {facility.facility_type.toUpperCase()} · {facility.district} · {facility.distance_m} m garis lurus
                        </Text>
                        <Text style={textStyle.supporting}>Jam menurut mitra · {facility.operating_hours}</Text>
                        <Text style={textStyle.supporting}>Kesiapan menurut mitra · {facility.readiness_status}</Text>
                        <Text style={textStyle.supporting}>Layanan · {facility.services.join(', ')}</Text>
                      </View>
                    )}
                  />
                )}
              </View>
            )}
          </>
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: 25, gap: 10 },
  feeds: { gap: 12 },
  wideFeeds: { flexDirection: 'row', alignItems: 'flex-start' },
  wideFeedCard: { flex: 1, maxWidth: '50%', minWidth: 0 },
  card: {
    padding: 16,
    gap: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  cardTitle: { color: color.ink, fontFamily: font.display, fontSize: 27 },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  headerTextGroup: { flex: 1, minWidth: 160 },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: { fontFamily: font.bold, fontSize: 12 },
  weatherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 6,
  },
  weatherIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: color.leaf,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weatherInfo: { flex: 1, gap: 2 },
  tempText: { color: color.ink, fontFamily: font.bold, fontSize: 16 },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingTop: 8,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
  tipText: { flex: 1 },
  warningBanner: {
    padding: 12,
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5B48C',
    backgroundColor: '#FDF3E7',
  },
  warningHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  warningTitle: { color: color.terracotta, fontFamily: font.bold, fontSize: 14 },
  warningItem: { color: color.ink, fontFamily: font.body, fontSize: 14, lineHeight: 20 },
  row: { paddingTop: 8, marginTop: 4, borderTopWidth: 1, borderTopColor: color.line },
});
