import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ApiError } from './ApiService';
import { DetailSection } from './detailUi';
import { Button, color, Loading, textStyle } from './ui';
import { useResource } from './useResource';
import {
  getVisitContext, visitApiOrigin, type VisitContext, type VisitFeed, type VisitSection,
} from './visitApi';

function PartnerCard<T>({ id, section, title, source, initial, select, empty, render }: {
  id: string;
  section: VisitSection;
  title: string;
  source: string;
  initial: VisitFeed<T>;
  select: (context: VisitContext) => VisitFeed<T> | undefined;
  empty: string;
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
    <View style={styles.card}>
      <Text accessibilityRole="header" style={textStyle.section}>{title}</Text>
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

export function VisitContextSection({ destinationId }: { destinationId: string }) {
  const load = useCallback((signal: AbortSignal) => getVisitContext(destinationId, signal), [destinationId]);
  const { state, retry } = useResource(visitApiOrigin ? load : null);

  return (
    <DetailSection title="Rencana Kunjungan">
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
            {state.data.hazards && (
              <PartnerCard
                id={destinationId}
                section="hazards"
                title="Kondisi jalan sekitar"
                source="LintasSiaga"
                initial={state.data.hazards}
                select={(context) => context.hazards}
                empty="Belum ada titik rawan yang tercatat di area ini."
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
          </>
        )}
    </DetailSection>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 10,
    padding: 14,
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  row: { paddingTop: 8, marginTop: 4, borderTopWidth: 1, borderTopColor: color.line },
});
