import { Platform } from 'react-native';

import { ApiError, normalizeApiOrigin } from './ApiService';

const localOrigin = Platform.OS === 'android' ? 'http://10.0.2.2:18085' : 'http://127.0.0.1:18085';
export const visitApiOrigin = normalizeApiOrigin(
  process.env.EXPO_PUBLIC_INTEGRATION_URL || (__DEV__ ? localOrigin : ''),
);

export type VisitSection = 'hazards' | 'facilities';

export type VisitFeed<T> = {
  status: 'ready' | 'empty' | 'stale' | 'unavailable';
  items: T[];
  fetched_at?: string;
};

export type Hazard = {
  id: number;
  incident_type: string;
  severity: number;
  status: 'Aktif' | 'Mereda';
  last_report_at?: string;
};

type Facility = {
  id: string;
  name: string;
  facility_type: string;
  district: string;
  services: string[];
  operating_hours: string;
  readiness_status: string;
  distance_m: number;
};

export type VisitContext = {
  scope: string;
  demo: boolean;
  hazards?: VisitFeed<Hazard>;
  facilities?: VisitFeed<Facility>;
};

export async function getVisitContext(id: string, signal: AbortSignal, section?: VisitSection): Promise<VisitContext> {
  const endpoint = visitApiOrigin + '/api/visit-context/' + encodeURIComponent(id);
  const response = await fetch(endpoint + (section ? '?section=' + section : ''), {
    signal, headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new ApiError(response.status);

  const data = await response.json() as VisitContext | null;
  const feed = data?.[section ?? 'hazards'];
  if (!data || typeof data.scope !== 'string' || typeof data.demo !== 'boolean'
    || !Array.isArray(feed?.items)
    || (!section && data.facilities !== undefined && !Array.isArray(data.facilities?.items))) {
    throw new Error('Format konteks kunjungan tidak sesuai.');
  }
  return data;
}
