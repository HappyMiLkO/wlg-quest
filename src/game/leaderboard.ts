/**
 * Таблица лидеров: общий зачёт на PHP-эндпоинте (happymilko.site)
 * с автоматическим переходом на локальный зачёт в localStorage
 * (GitHub Pages, file:// или недоступный сервер).
 */
import { isValidNickname, mergeLeaderboard, normalizeNickname, sanitizeEntry, sortLeaderboard } from './logic';
import type { LeaderboardEntry } from './types';

export const LEADERBOARD_KEY = 'wlg-quest-leaderboard-v1';
const API_PATH = 'api/leaderboard.php';
const TIMEOUT_MS = 5000;
const LOCAL_LIMIT = 100;

export type LeaderboardSource = 'server' | 'local';

function apiUrl(): string | null {
  if (typeof document === 'undefined') return null;
  try {
    return new URL(API_PATH, document.baseURI).toString();
  } catch {
    return null;
  }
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

function withTimeout(): { signal?: AbortSignal; done: () => void } {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    return { signal: ctrl.signal, done: () => clearTimeout(timer) };
  } catch {
    return { done: () => undefined };
  }
}

async function fetchRemote(): Promise<LeaderboardEntry[]> {
  const url = apiUrl();
  if (!url || typeof fetch !== 'function') throw new Error('api unavailable');
  const t = withTimeout();
  try {
    const res = await fetch(`${url}?limit=50`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: t.signal,
    });
    if (!res.ok) throw new Error(`http ${res.status}`);
    const data: unknown = await res.json();
    const list = (data as { entries?: unknown })?.entries;
    if (!Array.isArray(list)) throw new Error('bad payload');
    return mergeLeaderboard(list as LeaderboardEntry[]);
  } finally {
    t.done();
  }
}

/** Общий зачёт с сервера + локальные записи; при сбое — только локальные. */
export async function getLeaderboard(): Promise<{ entries: LeaderboardEntry[]; source: LeaderboardSource }> {
  const local = loadLocalEntries();
  try {
    const remote = await fetchRemote();
    return { entries: mergeLeaderboard(remote, local).slice(0, 50), source: 'server' };
  } catch {
    return { entries: local.slice(0, 50), source: 'local' };
  }
}

export interface SubmitResult {
  entry: LeaderboardEntry;
  source: LeaderboardSource;
  /** Строка сохранена в этом браузере (даже если сервер её не принял). */
  savedLocal: boolean;
}

/**
 * Отправляет итог забега: сначала в localStorage (чтобы результат не потерялся),
 * затем POST на сервер. Повторная отправка с тем же id сервером игнорируется.
 */
export async function submitScore(entry: LeaderboardEntry): Promise<SubmitResult> {
  const clean = sanitizeEntry({ ...entry, local: undefined });
  const safe: LeaderboardEntry = clean ?? entry;
  saveLocalEntry({ ...safe, local: false });

  const url = apiUrl();
  if (url && typeof fetch === 'function' && isValidNickname(safe.nickname)) {
    const t = withTimeout();
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          id: safe.id,
          nickname: normalizeNickname(safe.nickname),
          timeMs: safe.timeMs,
          hints: safe.hints,
          misses: safe.misses,
          found: safe.found,
          total: safe.total,
          date: safe.date,
        }),
        signal: t.signal,
      });
      if (res.ok) {
        return { entry: safe, source: 'server', savedLocal: true };
      }
    } catch {
      /* сервер недоступен — остаёмся в локальном зачёте */
    } finally {
      t.done();
    }
  }
  return { entry: { ...safe, local: true }, source: 'local', savedLocal: true };
}
