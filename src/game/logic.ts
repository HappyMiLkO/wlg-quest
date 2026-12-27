import { TOTAL_ITEMS, ZONES } from './data';
import type { ItemDef, LeaderboardEntry, Progress, ZoneDef, ZoneId } from './types';

export const ZONE_BY_ID: Record<ZoneId, ZoneDef> = ZONES.reduce(
  (acc, z) => {
    acc[z.id] = z;
    return acc;
  },
  {} as Record<ZoneId, ZoneDef>,
);

export const ZONE_IDS: ZoneId[] = ZONES.map((z) => z.id);

export const NICK_MIN = 2;
export const NICK_MAX = 20;

export function emptyFound(): Record<ZoneId, string[]> {
  return ZONE_IDS.reduce(
    (acc, id) => {
      acc[id] = [];
      return acc;
    },
    {} as Record<ZoneId, string[]>,
  );
}

export function createProgress(muted = false, nickname = ''): Progress {
  return {
    found: emptyFound(),
    hints: 0,
    misses: 0,
    startedAt: null,
    finishedAt: null,
    introSeen: false,
    muted,
    nickname: normalizeNickname(nickname),
    submittedAt: null,
  };
}

/** Убирает управляющие символы и уголки, схлопывает пробелы, режет до 20 знаков. */
export function normalizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(clean).slice(0, NICK_MAX).join('').trim();
}

const BLOCKED_NICK_ROOTS = [
  'хуй', 'хуя', 'хуе', 'пизд', 'бляд', 'блят', 'ебат', 'ебал', 'ебан', 'ебу', 'заеб', 'наеб', 'уеб',
  'мудак', 'мудил', 'сука', 'долбоеб', 'пидор', 'пидар', 'гандон', 'манда', 'залуп',
  'fuck', 'shit', 'bitch', 'cunt', 'asshole', 'pussy', 'cock', 'dick',
];

/** Простейший фильтр мата/оскорблений в нике (как в PHP API). */
export function isNicknameBlocked(raw: unknown): boolean {
  const flat = normalizeNickname(raw)
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, '');
  if (!flat) return false;
  return BLOCKED_NICK_ROOTS.some((root) => flat.includes(root));
}

export function isValidNickname(raw: unknown): boolean {
  const nick = normalizeNickname(raw);
  const len = Array.from(nick).length;
  return len >= NICK_MIN && len <= NICK_MAX && !isNicknameBlocked(nick);
}

/** Приводит произвольные данные из localStorage к валидному Progress. */
export function normalizeProgress(raw: unknown): Progress {
  const base = createProgress();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Progress>;
  for (const zone of ZONES) {
    const list = Array.isArray(r.found?.[zone.id]) ? r.found![zone.id] : [];
    const valid = new Set(zone.items.map((i) => i.id));
    base.found[zone.id] = Array.from(new Set(list.filter((id) => typeof id === 'string' && valid.has(id))));
  }
  base.hints = Number.isFinite(r.hints) ? Math.max(0, Math.floor(r.hints as number)) : 0;
  base.misses = Number.isFinite(r.misses) ? Math.max(0, Math.floor(r.misses as number)) : 0;
  base.startedAt = Number.isFinite(r.startedAt) ? (r.startedAt as number) : null;
  base.finishedAt = Number.isFinite(r.finishedAt) ? (r.finishedAt as number) : null;
  base.introSeen = Boolean(r.introSeen);
  base.muted = Boolean(r.muted);
  base.nickname = normalizeNickname(r.nickname);
  base.submittedAt = Number.isFinite(r.submittedAt) ? (r.submittedAt as number) : null;
  return base;
}

export function isFound(p: Progress, zoneId: ZoneId, itemId: string): boolean {
  return p.found[zoneId].includes(itemId);
}

export function foundInZone(p: Progress, zoneId: ZoneId): number {
  return p.found[zoneId].length;
}

export function foundOnScreen(p: Progress, zoneId: ZoneId, screenId: string): ItemDef[] {
  const zone = ZONE_BY_ID[zoneId];
  return zone.items.filter((i) => i.screen === screenId && p.found[zoneId].includes(i.id));
}

export function itemsOnScreen(zoneId: ZoneId, screenId: string): ItemDef[] {
  return ZONE_BY_ID[zoneId].items.filter((i) => i.screen === screenId);
}

export function remainingInZone(p: Progress, zoneId: ZoneId): ItemDef[] {
  const zone = ZONE_BY_ID[zoneId];
  return zone.items.filter((i) => !p.found[zoneId].includes(i.id));
}

export function isZoneComplete(p: Progress, zoneId: ZoneId): boolean {
  return p.found[zoneId].length >= ZONE_BY_ID[zoneId].items.length;
}

export function isGameComplete(p: Progress): boolean {
  return ZONE_IDS.every((id) => isZoneComplete(p, id));
}

export function totalFound(p: Progress): number {
  return ZONE_IDS.reduce((sum, id) => sum + p.found[id].length, 0);
}

export function completedZones(p: Progress): ZoneId[] {
  return ZONE_IDS.filter((id) => isZoneComplete(p, id));
}

export interface Hint {
  zoneId: ZoneId;
  screenId: string;
  itemId: string;
  /** Подсказка указывает на другую комнату, а не на текущую */
  otherScreen: boolean;
}

/**
 * Выбирает подсказку: сначала ищет ненайденный предмет в текущей комнате,
 * иначе — в первой по порядку комнате, где ещё что-то осталось.
 */
export function nextHint(p: Progress, zoneId: ZoneId, currentScreen: string | null): Hint | null {
  const remaining = remainingInZone(p, zoneId);
  if (remaining.length === 0) return null;
  const here = remaining.find((i) => i.screen === currentScreen);
  if (here) {
    return { zoneId, screenId: here.screen, itemId: here.id, otherScreen: false };
  }
  const first = remaining[0];
  return { zoneId, screenId: first.screen, itemId: first.id, otherScreen: true };
}

/** Комната, в которой есть ненайденные предметы (для стартового экрана зоны). */
export function firstUnfinishedScreen(p: Progress, zoneId: ZoneId): string {
  const zone = ZONE_BY_ID[zoneId];
  const remaining = remainingInZone(p, zoneId);
  const screen = remaining.length ? remaining[0].screen : zone.screens[0].id;
  return screen;
}

export function ensureStarted(p: Progress, now: number): Progress {
  return p.startedAt === null ? { ...p, startedAt: now } : p;
}

export function elapsedMs(p: Progress, now: number): number {
  if (p.startedAt === null) return 0;
  const end = p.finishedAt ?? now;
  return Math.max(0, end - p.startedAt);
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (m === 0) return `${s} с`;
  return `${m} мин ${String(s).padStart(2, '0')} с`;
}

export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function itemsWord(n: number): string {
  return plural(n, 'предмет', 'предмета', 'предметов');
}

export function roomsWord(n: number): string {
  return plural(n, 'комната', 'комнаты', 'комнат');
}

export function zonesWord(n: number): string {
  return plural(n, 'локация', 'локации', 'локаций');
}

export function memoriesWord(n: number): string {
  return plural(n, 'воспоминание', 'воспоминания', 'воспоминаний');
}

/**
 * Итог забега для таблицы лидеров. Возвращает null, пока игра не пройдена,
 * ник не введён или забег уже отправлялся.
 */
export function buildLeaderboardEntry(p: Progress, now: number): LeaderboardEntry | null {
  if (!isGameComplete(p) || p.finishedAt === null || !isValidNickname(p.nickname)) return null;
  const startedAt = p.startedAt ?? p.finishedAt;
  return {
    id: `run-${startedAt}-${p.finishedAt}`,
    nickname: normalizeNickname(p.nickname),
    timeMs: Math.max(0, Math.round(elapsedMs(p, Math.max(now, p.finishedAt)))),
    hints: p.hints,
    misses: p.misses,
    found: Math.min(totalFound(p), TOTAL_ITEMS),
    total: TOTAL_ITEMS,
    date: new Date(p.finishedAt).toISOString(),
  };
}

/** Проверка строки таблицы лидеров (приходит из localStorage или API). */
export function sanitizeEntry(raw: unknown): LeaderboardEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<LeaderboardEntry>;
  const id = typeof r.id === 'string' ? r.id.trim() : '';
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return null;
  if (!isValidNickname(r.nickname)) return null;
  const timeMs = Number(r.timeMs);
  const hints = Number(r.hints);
  const misses = Number(r.misses);
  if (!Number.isFinite(timeMs) || timeMs < 1000 || timeMs > 7 * 24 * 3600 * 1000) return null;
  if (!Number.isFinite(hints) || hints < 0 || hints > 1000) return null;
  if (!Number.isFinite(misses) || misses < 0 || misses > 100000) return null;
  const found = Number.isFinite(Number(r.found)) ? Math.max(0, Math.floor(Number(r.found))) : TOTAL_ITEMS;
  const total = Number.isFinite(Number(r.total)) ? Math.max(1, Math.floor(Number(r.total))) : TOTAL_ITEMS;
  const date = typeof r.date === 'string' && !Number.isNaN(Date.parse(r.date)) ? new Date(r.date).toISOString() : new Date(0).toISOString();
  return {
    id,
    nickname: normalizeNickname(r.nickname),
    timeMs: Math.round(timeMs),
    hints: Math.floor(hints),
    misses: Math.floor(misses),
    found: Math.min(found, total),
    total,
    date,
    ...(r.local ? { local: true } : {}),
  };
}

/** Сортировка таблицы: время, затем подсказки, промахи, дата, ник. */
export function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort(
    (a, b) =>
      a.timeMs - b.timeMs ||
      a.hints - b.hints ||
      a.misses - b.misses ||
      Date.parse(a.date) - Date.parse(b.date) ||
      a.nickname.localeCompare(b.nickname, 'ru'),
  );
}

/** Склеивает записи без дублей по id (первая встреченная побеждает). */
export function mergeLeaderboard(...lists: LeaderboardEntry[][]): LeaderboardEntry[] {
  const seen = new Set<string>();
  const out: LeaderboardEntry[] = [];
  for (const list of lists) {
    for (const raw of list) {
      const e = sanitizeEntry(raw);
      if (!e || seen.has(e.id)) continue;
      seen.add(e.id);
      out.push(e);
    }
  }
  return sortLeaderboard(out);
}

export function buildShareText(p: Progress, now: number): string {
  const t = formatDuration(elapsedMs(p, now));
  const nick = normalizeNickname(p.nickname);
  const who = isValidNickname(nick) ? `Игрок ${nick} · ` : '';
  return [
    `Я спас(ла) эфир WELOVEGAMES! 🎮`,
    `${who}«WELOVEGAMES: Квартирный вопрос» — ${totalFound(p)}/${TOTAL_ITEMS} артефактов,`,
    `время: ${t}, подсказок: ${p.hints}, промахов: ${p.misses}.`,
    `Все ${ZONES.length} ${memoriesWord(ZONES.length)} возвращены в WLG Universe. До эфира 30 декабря готов!`,
  ].join('\n');
}
