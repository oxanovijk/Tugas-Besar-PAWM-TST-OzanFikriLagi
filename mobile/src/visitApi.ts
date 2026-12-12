import { ApiError, normalizeApiOrigin } from './ApiService';
import { apiOrigin } from './catalog';

export const visitApiOrigin = normalizeApiOrigin(
  (__DEV__ && process.env.EXPO_PUBLIC_INTEGRATION_URL) || apiOrigin,
);

export type VisitSection = 'hazards' | 'facilities' | 'weather';

export type CrowdLevel = 'low' | 'moderate' | 'high' | 'very_high';

export type WeatherInfo = {
  temperature_c: number;
  feels_like_c?: number | null;
  humidity?: number | null;
  condition: string;
  description: string;
  icon: string;
  weather_code: number;
  wind_speed_ms?: number | null;
  source: 'openweathermap' | 'fallback';
  fetched_at?: string | null;
};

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
  weather?: WeatherInfo;
  crowd_level?: CrowdLevel;
  best_visit_time?: string;
  warnings?: string[];
};

const CROWD_LEVELS = new Set<CrowdLevel>(['low', 'moderate', 'high', 'very_high']);

function isWeatherInfo(value: unknown): value is WeatherInfo {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return typeof record.temperature_c === 'number'
    && Number.isFinite(record.temperature_c)
    && typeof record.condition === 'string'
    && typeof record.description === 'string'
    && typeof record.icon === 'string'
    && typeof record.weather_code === 'number'
    && Number.isFinite(record.weather_code)
    && (record.source === 'openweathermap' || record.source === 'fallback');
}

function isCrowdLevel(value: unknown): value is CrowdLevel {
  return typeof value === 'string' && CROWD_LEVELS.has(value as CrowdLevel);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export async function getVisitContext(id: string, signal: AbortSignal, section?: VisitSection): Promise<VisitContext> {
  const endpoint = visitApiOrigin + '/api/visit-context/' + encodeURIComponent(id);
  const response = await fetch(endpoint + (section ? '?section=' + section : ''), {
    signal, headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new ApiError(response.status);

  const data = await response.json() as VisitContext | null;
  if (!data || typeof data.scope !== 'string' || typeof data.demo !== 'boolean') {
    throw new Error('Format konteks kunjungan tidak sesuai.');
  }

  const validSection = section === 'weather'
    ? isWeatherInfo(data.weather)
    : section
      ? Array.isArray(data[section]?.items)
      : (Array.isArray(data.hazards?.items) || isWeatherInfo(data.weather));

  const validOptionals = (!section ? (data.hazards === undefined || Array.isArray(data.hazards?.items)) : true)
    && (!section ? (data.facilities === undefined || Array.isArray(data.facilities?.items)) : true)
    && (data.weather === undefined || isWeatherInfo(data.weather))
    && (data.crowd_level === undefined || isCrowdLevel(data.crowd_level))
    && (data.best_visit_time === undefined || typeof data.best_visit_time === 'string')
    && (data.warnings === undefined || isStringArray(data.warnings));

  if (!validSection || !validOptionals) {
    throw new Error('Format konteks kunjungan tidak sesuai.');
  }
  return data;
}
