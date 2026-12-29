import {
  ApiMeta,
  CalendarPayload,
  CampusPlacesPayload,
  CatalogFile,
  CatalogPayload,
  CommunityPayload,
  DEFAULT_GRADUATION_RULES,
  DietiStatusPayload,
  GraduationRulesPayload,
  SchedulePayload,
  ToolsPayload,
  unpackFilesCompact,
} from '../types/models';

export const API_BASE_URL = 'https://carloj005.github.io/UNINA-INFORMATICA';
export const REPO_BASE_URL = 'https://github.com/Carloj005/UNINA-INFORMATICA';

const CACHE_PREFIX = 'neacode_api_cache_v1_';
const HASHES_KEY = 'neacode_api_hashes_v1';

export interface AppRemoteData {
  meta: ApiMeta | null;
  catalog: CatalogPayload | null;
  files: CatalogFile[];
  calendar: CalendarPayload | null;
  schedule: SchedulePayload | null;
  campusPlaces: CampusPlacesPayload | null;
  graduationRules: GraduationRulesPayload;
  community: CommunityPayload | null;
  tools: ToolsPayload | null;
  dietiStatus: DietiStatusPayload | null;
  lastSyncedAt: number | null;
}

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: unknown): void {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status} su ${url}`);
  return (await res.json()) as T;
}

export function loadCachedRemoteData(): AppRemoteData {
  const catalog = readCache<CatalogPayload>('catalog');
  return {
    meta: readCache<ApiMeta>('meta'),
    catalog,
    files: unpackFilesCompact(catalog?.filesCompact),
    calendar: readCache<CalendarPayload>('calendar'),
    schedule: readCache<SchedulePayload>('schedule'),
    campusPlaces: readCache<CampusPlacesPayload>('campusPlaces'),
    graduationRules: readCache<GraduationRulesPayload>('graduationRules') ?? DEFAULT_GRADUATION_RULES,
    community: readCache<CommunityPayload>('community'),
    tools: readCache<ToolsPayload>('tools'),
    dietiStatus: readCache<DietiStatusPayload>('dietiStatus'),
    lastSyncedAt: readCache<number>('lastSyncedAt'),
  };
}

export async function syncRemoteData(force = false): Promise<AppRemoteData> {
  const cached = loadCachedRemoteData();
  const prevHashes = readCache<Record<string, string>>(HASHES_KEY) ?? {};

  const meta = await fetchJson<ApiMeta>(`${API_BASE_URL}/api/v1/meta.json`);
  writeCache('meta', meta);

  const endpoints = meta.endpoints;
  const hashes = meta.hashes;

  async function fetchIfChanged<T>(
    key: keyof typeof hashes,
    relUrl: string,
    fallback: T | null,
  ): Promise<T | null> {
    const nextHash = hashes?.[key] ?? '';
    if (!force && fallback && nextHash && prevHashes[key] === nextHash) {
      return fallback;
    }
    try {
      const fullUrl = relUrl.startsWith('http') ? relUrl : `${API_BASE_URL}/${relUrl.replace(/^\//, '')}`;
      const data = await fetchJson<T>(fullUrl);
      writeCache(key, data);
      return data;
    } catch {
      return fallback;
    }
  }

  const [catalog, calendar, schedule, campusPlaces, graduationRules, community, tools, dietiStatus] =
    await Promise.all([
      fetchIfChanged<CatalogPayload>('catalog', endpoints.catalog || 'api/v1/catalog.json', cached.catalog),
      fetchIfChanged<CalendarPayload>('calendar', endpoints.calendar || 'api/v1/calendar.json', cached.calendar),
      fetchIfChanged<SchedulePayload>('schedule', endpoints.schedule || 'api/v1/schedule.json', cached.schedule),
      fetchIfChanged<CampusPlacesPayload>(
        'campusPlaces',
        endpoints.campusPlaces || 'api/v1/campus_places.json',
        cached.campusPlaces,
      ),
      fetchIfChanged<GraduationRulesPayload>(
        'graduationRules',
        endpoints.graduationRules || 'api/v1/graduation_rules.json',
        cached.graduationRules,
      ),
      fetchIfChanged<CommunityPayload>(
        'community',
        endpoints.community || 'api/v1/community.json',
        cached.community,
      ),
      fetchIfChanged<ToolsPayload>('tools', endpoints.tools || 'api/v1/tools.json', cached.tools),
      fetchDietiStatus(endpoints.statusLive, endpoints.statusFallback, cached.dietiStatus),
    ]);

  writeCache(HASHES_KEY, hashes);
  const now = Date.now();
  writeCache('lastSyncedAt', now);

  return {
    meta,
    catalog,
    files: unpackFilesCompact(catalog?.filesCompact),
    calendar,
    schedule,
    campusPlaces,
    graduationRules: graduationRules ?? DEFAULT_GRADUATION_RULES,
    community,
    tools,
    dietiStatus,
    lastSyncedAt: now,
  };
}

async function fetchDietiStatus(
  liveUrl: string,
  fallbackRel: string,
  cached: DietiStatusPayload | null,
): Promise<DietiStatusPayload | null> {
  const candidates = [
    liveUrl || 'https://raw.githubusercontent.com/Carloj005/UNINA-INFORMATICA/status-data/dieti_status.json',
    `${API_BASE_URL}/${(fallbackRel || 'data/dieti_status.json').replace(/^\//, '')}`,
  ];
  for (const url of candidates) {
    try {
      const data = await fetchJson<DietiStatusPayload>(url);
      writeCache('dietiStatus', data);
      return data;
    } catch {
      // try next candidate
    }
  }
  return cached;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}
