/**
 * Таблица лидеров: общий зачёт на PHP-эндпоинте (happymilko.site)
 * с автоматическим переходом на локальный зачёт в localStorage
 * (нет сети, недоступный сервер или file://).
 *
 * На основном сайте и в локальной разработке API берётся относительным
 * путём, на зеркалах (GitHub Pages) — с общего сервера happymilko.site
 * (в PHP API для зеркала открыт CORS). Офлайн-результаты сохраняются
 * в localStorage и досылаются при следующем открытии таблицы.
 */
import { isValidNickname, mergeLeaderboard, normalizeNickname, sanitizeEntry, sortLeaderboard } from './logic';
import type { LeaderboardEntry } from './types';

export const LEADERBOARD_KEY = 'wlg-quest-leaderboard-v1';
export const ONLINE_API_URL = 'https://happymilko.site/games/wlgquest/api/leaderboard.php';
const API_PATH = 'api/leaderboard.php';
const TIMEOUT_MS = 5000;
const LOCAL_LIMIT = 100;
const TABLE_LIMIT = 50;
const MAIN_HOST_RE = /(^|\.)happymilko\.site$/i;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export type LeaderboardSource = 'server' | 'local';

/**
 * Куда ходить за общим зачётом:
 *  - основной сайт и локальная разработка/предпросмотр — относительный api/leaderboard.php;
 *  - зеркала (GitHub Pages и др.) — общий PHP на happymilko.site.
 */
export function resolveApiUrl(opts: { baseURI: string; hostname: string }): string | null {
  try {
    if (MAIN_HOST_RE.test(opts.hostname) || LOCAL_HOSTS.has(opts.hostname.toLowerCase())) {
      return new URL(API_PATH, opts.baseURI).toString();
    }
    return ONLINE_API_URL;
  } catch {
    return null;
  }
}

function apiUrl(): string | null {
  if (typeof document === 'undefined' || typeof location === 'undefined') return null;
  return resolveApiUrl({ baseURI: document.baseURI, hostname: location.hostname });
}

/** localStorage может быть недоступен (приватный режим) — тогда просто пусто. */
export function loadLocalEntries(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: LeaderboardEntry[] = [];
    for (const item of parsed) {
      const e = sanitizeEntry(item);
      if (e) out.push(e);
    }
    return sortLeaderboard(out);
  } catch {
    return [];
  }
}

export function saveLocalEntry(entry: LeaderboardEntry): void {
  try {
    const merged = mergeLeaderboard([entry], loadLocalEntries()).slice(0, LOCAL_LIMIT);
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(merged));
  } catch {
    /* приватный режим или переполненное хранилище */
  }
}

export function removeLocalEntry(id: string): void {
  try {
    const rest = loadLocalEntries().filter((e) => e.id !== id);
    if (rest.length === 0) localStorage.removeItem(LEADERBOARD_KEY);
    else localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(rest));
  } catch {
    /* приватный режим */
  }
}

function withTimeout(): { signal?: AbortSignal; done: () => void } {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    return { signal: ctrl.signal, done: () => clearTimeout(timer) };
  } catch {
    return { done: () => undefined };
  }
}

interface RemotePayload {
  ok?: unknown;
  total?: unknown;
  entries?: unknown;
}

async function fetchRemote(): Promise<{ entries: LeaderboardEntry[]; total: number }> {
  const url = apiUrl();
  if (!url || typeof fetch !== 'function') throw new Error('api unavailable');
  const t = withTimeout();
  try {
    const res = await fetch(`${url}?limit=${TABLE_LIMIT}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: t.signal,
    });
    if (!res.ok) throw new Error(`http ${res.status}`);
    const data = (await res.json()) as RemotePayload | null;
    const list = data?.entries;
    if (!Array.isArray(list)) throw new Error('bad payload');
    const entries = mergeLeaderboard(list as LeaderboardEntry[]);
    const totalRaw = Number(data?.total);
    const total = Number.isFinite(totalRaw) ? Math.max(entries.length, Math.floor(totalRaw)) : entries.length;
    return { entries, total };
  } finally {
    t.done();
  }
}

interface RemoteSubmit {
  ok?: unknown;
  saved?: unknown;
  keptBetter?: unknown;
  entry?: unknown;
}

async function postRemote(
  entry: LeaderboardEntry,
): Promise<{ ok: boolean; entry: LeaderboardEntry | null; keptBetter: boolean }> {
  const url = apiUrl();
  if (!url || typeof fetch !== 'function' || !isValidNickname(entry.nickname)) {
    return { ok: false, entry: null, keptBetter: false };
  }
  const t = withTimeout();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        id: entry.id,
        nickname: normalizeNickname(entry.nickname),
        timeMs: entry.timeMs,
        hints: entry.hints,
        misses: entry.misses,
        found: entry.found,
        total: entry.total,
        date: entry.date,
      }),
      signal: t.signal,
    });
    if (!res.ok) return { ok: false, entry: null, keptBetter: false };
    let data: RemoteSubmit | null = null;
    try {
      data = (await res.json()) as RemoteSubmit;
    } catch {
      data = null;
    }
    if (!data || data.ok !== true) return { ok: false, entry: null, keptBetter: false };
    const rawEntry =
      data.entry && typeof data.entry === 'object' ? { ...(data.entry as object), local: undefined } : null;
    const canonical = rawEntry ? sanitizeEntry(rawEntry) : null;
    return { ok: true, entry: canonical ?? entry, keptBetter: data.keptBetter === true };
  } catch {
    return { ok: false, entry: null, keptBetter: false };
  } finally {
    t.done();
  }
}

export interface LeaderboardResult {
  entries: LeaderboardEntry[];
  source: LeaderboardSource;
  /** Сколько всего участников в зачёте (на сервере — все, локально — сколько есть). */
  total: number;
}

/** Общий зачёт с сервера + локальные записи; при сбое — только локальные. */
export async function getLeaderboard(): Promise<LeaderboardResult> {
  const local = loadLocalEntries();
  try {
    const remote = await fetchRemote();
    const entries = mergeLeaderboard(remote.entries, local).slice(0, TABLE_LIMIT);
    return { entries, source: 'server', total: Math.max(remote.total, entries.length) };
  } catch {
    return { entries: local.slice(0, TABLE_LIMIT), source: 'local', total: local.length };
  }
}

export interface SubmitResult {
  /** Запись, которая представляет игрока в таблице (на сервере — его лучший забег). */
  entry: LeaderboardEntry;
  source: LeaderboardSource;
  /** Строка сохранена в этом браузере (сервер был недоступен). */
  savedLocal: boolean;
  /** На сервере уже был лучший результат этого ника — он и остался в таблице. */
  keptBetter: boolean;
}

/**
 * Отправляет итог забега на сервер. Если сервер недоступен — сохраняет
 * его в localStorage (с пометкой local) для следующей синхронизации.
 */
export async function submitScore(entry: LeaderboardEntry): Promise<SubmitResult> {
  const clean = sanitizeEntry({ ...entry, local: undefined });
  const safe: LeaderboardEntry = clean ?? entry;

  const posted = await postRemote(safe);
  if (posted.ok) {
    removeLocalEntry(safe.id);
    return {
      entry: posted.entry ?? safe,
      source: 'server',
      savedLocal: false,
      keptBetter: posted.keptBetter,
    };
  }

  const localEntry: LeaderboardEntry = { ...safe, local: true };
  saveLocalEntry(localEntry);
  return { entry: localEntry, source: 'local', savedLocal: true, keptBetter: false };
}

/**
 * Досылает на сервер забеги, сохранённые локально, пока сервер был недоступен.
 * Возвращает число успешно отправленных записей.
 */
export async function syncLocalEntries(): Promise<number> {
  const pending = loadLocalEntries().filter((e) => e.local);
  if (pending.length === 0) return 0;
  let synced = 0;
  let failures = 0;
  for (const entry of pending) {
    const posted = await postRemote(entry);
    if (posted.ok) {
      removeLocalEntry(entry.id);
      synced += 1;
      failures = 0;
    } else if (++failures >= 2) {
      break;
    }
  }
  return synced;
}
