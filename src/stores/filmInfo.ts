import { ref } from 'vue';
import { defineStore } from 'pinia';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/auth';

export type FilmInfo = {
  cpl: string;
  hasCreditsStinger: boolean | null;
  intermissionTimeMs: number | null;
  updatedAt: string;
  updatedBy: string | null;
  updatedByProfile: {
    username: string | null;
    avatarUrl: string | null;
  } | null;
};

type ApiFilmInfo = {
  cpl: string;
  has_credits_stinger: boolean | null;
  intermission_time_ms: number | null;
  updated_at: string;
  updated_by: string | null;
};

type ApiProfileSummary = {
  id: string;
  username: string | null;
  avatar_url: string | null;
};

function isApiFilmInfo(value: unknown): value is ApiFilmInfo {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;

  const row = value as Record<string, unknown>;

  return typeof row.cpl === 'string'
    && row.cpl.length > 0
    && (
      row.has_credits_stinger === null
      ||
      typeof row.has_credits_stinger === 'boolean')
    && (
      row.intermission_time_ms === null
      || (
        typeof row.intermission_time_ms === 'number'
        && Number.isInteger(row.intermission_time_ms)
        && row.intermission_time_ms >= 0
      )
    )
    && typeof row.updated_at === 'string'
    && Number.isFinite(Date.parse(row.updated_at))
    && (typeof row.updated_by === 'string' || row.updated_by === null);
}

function isApiProfileSummary(value: unknown): value is ApiProfileSummary {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;

  return typeof row.id === 'string'
    && (typeof row.username === 'string' || row.username === null)
    && (typeof row.avatar_url === 'string' || row.avatar_url === null);
}

async function fetchAuthorProfiles(ids: string[]): Promise<Map<string, NonNullable<FilmInfo['updatedByProfile']>>> {
  if (!ids.length) return new Map();

  const { data: payload, error: profileError } = await supabase
    .from('profiles')
    .select('id, username, avatar_url')
    .in('id', ids);
  if (profileError) throw profileError;
  if (!Array.isArray(payload)) throw new Error('Profile response was not a list');

  const profilesById = new Map<string, NonNullable<FilmInfo['updatedByProfile']>>();
  payload.forEach((profile: unknown, index: number) => {
    if (!isApiProfileSummary(profile)) {
      throw new Error(`Invalid profile record at index ${index}`);
    }
    profilesById.set(profile.id, {
      username: profile.username,
      avatarUrl: profile.avatar_url,
    });
  });

  return profilesById;
}

function normalizeCpl(cpl: string): string {
  return cpl.trim().toUpperCase();
}

export function getCplPrefix(cpl: string): string {
  return normalizeCpl(cpl).split('_')[0].replace('-IMX', '');
}

export const useFilmInfoStore = defineStore('filmInfo', () => {
  const authStore = useAuthStore();
  const records = ref<FilmInfo[]>([]);
  const status = ref<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  const error = ref<Error | null>(null);

  let loadPromise: Promise<void> | null = null;

  function loadFilmInfo(): Promise<void> {
    if (status.value === 'loaded') return Promise.resolve();
    if (loadPromise) return loadPromise;

    loadPromise = fetchFilmInfo().finally(() => {
      loadPromise = null;
    });

    return loadPromise;
  }

  async function fetchFilmInfo(): Promise<void> {
    status.value = 'loading';
    error.value = null;

    try {
      const { data: payload, error: filmInfoError } = await supabase
        .from('film_info')
        .select('cpl, has_credits_stinger, intermission_time_ms, updated_at, updated_by')
        .order('updated_at', { ascending: false })
        .order('cpl', { ascending: true });
      if (filmInfoError) throw filmInfoError;
      if (!Array.isArray(payload)) {
        throw new Error('Film info response was not a list');
      }

      const apiRecords = payload.map((row: unknown, index: number) => {
        if (!isApiFilmInfo(row)) {
          throw new Error(`Invalid film info record at index ${index}`);
        }

        const record: FilmInfo = {
          cpl: row.cpl,
          hasCreditsStinger: row.has_credits_stinger,
          intermissionTimeMs: row.intermission_time_ms,
          updatedAt: row.updated_at,
          updatedBy: row.updated_by,
          updatedByProfile: null,
        };
        return {
          record,
          updatedBy: row.updated_by,
        };
      });

      const updatedByIds = [...new Set(
        apiRecords.flatMap(({ updatedBy }) => updatedBy ? [updatedBy] : []),
      )];
      if (updatedByIds.length) {
        const profileById = await fetchAuthorProfiles(updatedByIds);

        apiRecords.forEach(({ record }) => {
          if (record.updatedBy) {
            record.updatedByProfile = profileById.get(record.updatedBy) ?? null;
          }
        });
      }

      records.value = apiRecords.map(({ record }) => record);
      status.value = 'loaded';
    } catch (cause) {
      const loadError = cause instanceof Error ? cause : new Error(String(cause));
      error.value = loadError;
      status.value = 'error';
      throw loadError;
    }
  }

  async function getFilmInfo(cpl: string): Promise<FilmInfo | undefined> {
    await loadFilmInfo();

    const normalizedCpl = normalizeCpl(cpl);
    const exactMatch = records.value.find(record => normalizeCpl(record.cpl) === normalizedCpl);
    if (exactMatch) return exactMatch;

    const prefix = getCplPrefix(cpl);
    if (!prefix) return undefined;

    return records.value
      .filter(record => getCplPrefix(record.cpl) === prefix)
      .sort((a, b) =>
        Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
        || (a.cpl < b.cpl ? -1 : a.cpl > b.cpl ? 1 : 0),
      )[0];
  }

  async function saveFilmInfo(filmInfo: Pick<FilmInfo, 'cpl' | 'hasCreditsStinger' | 'intermissionTimeMs'>): Promise<FilmInfo> {
    if (!authStore.user) {
      throw new Error('You must be signed in to save film info');
    }

    const cpl = filmInfo.cpl.trim();
    if (!cpl) throw new Error('CPL cannot be empty');

    const { data, error: saveError } = await supabase
      .from('film_info')
      .upsert({
        cpl,
        has_credits_stinger: filmInfo.hasCreditsStinger,
        intermission_time_ms: filmInfo.intermissionTimeMs,
      }, { onConflict: 'cpl' })
      .select('cpl, has_credits_stinger, intermission_time_ms, updated_at, updated_by')
      .single();

    if (saveError) throw saveError;
    if (!isApiFilmInfo(data)) throw new Error('Invalid saved film info response');

    const savedFilmInfo: FilmInfo = {
      cpl: data.cpl,
      hasCreditsStinger: data.has_credits_stinger,
      intermissionTimeMs: data.intermission_time_ms,
      updatedAt: data.updated_at,
      updatedBy: data.updated_by,
      updatedByProfile: authStore.profile?.id === data.updated_by
        ? {
          username: authStore.profile.username,
          avatarUrl: authStore.profile.avatar_url,
        }
        : null,
    };
    const existingIndex = records.value.findIndex(record => normalizeCpl(record.cpl) === normalizeCpl(cpl));
    if (existingIndex < 0) records.value.push(savedFilmInfo);
    else records.value[existingIndex] = savedFilmInfo;

    return savedFilmInfo;
  }

  return { records, status, error, loadFilmInfo, getFilmInfo, saveFilmInfo };
});