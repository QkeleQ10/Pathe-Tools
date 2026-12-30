import { ref } from 'vue';
import { defineStore } from 'pinia';

const endpoint = import.meta.env.VITE_SUPABASE_URL + '/rest/v1/film_info';

export type FilmInfo = {
  cpl: string;
  hasCreditsStinger: boolean | null;
  intermissionTimeMs: number | null;
  updatedAt: string;
};

type ApiFilmInfo = {
  cpl: string;
  has_credits_stinger: boolean | null;
  intermission_time_ms: number | null;
  updated_at: string;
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
    && Number.isFinite(Date.parse(row.updated_at));
}

function normalizeCpl(cpl: string): string {
  return cpl.trim().toUpperCase();
}

export function getCplPrefix(cpl: string): string {
  return normalizeCpl(cpl).split('_')[0].replace('-IMX', '');
}

export const useFilmInfoStore = defineStore('filmInfo', () => {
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
      const apiKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      if (!apiKey) {
        throw new Error('Missing VITE_SUPABASE_PUBLISHABLE_KEY configuration');
      }

      const url = new URL(endpoint);
      url.searchParams.set(
        'select',
        'cpl,has_credits_stinger,intermission_time_ms,updated_at',
      );
      url.searchParams.set('order', 'updated_at.desc,cpl.asc');

      const response = await fetch(url, {
        headers: {
          apikey: apiKey,
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        const details = await response.text();
        throw new Error(
          `Film info request failed (${response.status}): ${details || response.statusText}`,
        );
      }

      const payload: unknown = await response.json();
      if (!Array.isArray(payload)) {
        throw new Error('Film info response was not a list');
      }

      const loadedRecords = payload.map((row: unknown, index: number) => {
        if (!isApiFilmInfo(row)) {
          throw new Error(`Invalid film info record at index ${index}`);
        }

        return {
          cpl: row.cpl,
          hasCreditsStinger: row.has_credits_stinger,
          intermissionTimeMs: row.intermission_time_ms,
          updatedAt: row.updated_at,
        };
      });

      records.value = loadedRecords;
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

  return { records, status, error, loadFilmInfo, getFilmInfo };
});