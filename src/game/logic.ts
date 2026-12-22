import { TOTAL_ITEMS, ZONES } from './data';
import type { ItemDef, Progress, ZoneDef, ZoneId } from './types';

export const ZONE_BY_ID: Record<ZoneId, ZoneDef> = ZONES.reduce(
  (acc, z) => {
    acc[z.id] = z;
    return acc;
  },
  {} as Record<ZoneId, ZoneDef>,
);

export const ZONE_IDS: ZoneId[] = ZONES.map((z) => z.id);

export function createProgress(muted = false): Progress {
  return {
    found: { aqua: [], awards: [], meetup: [], birthday: [] },
    hints: 0,
    misses: 0,
    startedAt: null,
    finishedAt: null,
    introSeen: false,
    muted,
  };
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

export function buildShareText(p: Progress, now: number): string {
  const t = formatDuration(elapsedMs(p, now));
  return [
    `Я спас(ла) эфир WELOVEGAMES! 🎮`,
    `«WELOVEGAMES: Квартирный вопрос» — ${totalFound(p)}/${TOTAL_ITEMS} артефактов,`,
    `время: ${t}, подсказок: ${p.hints}, промахов: ${p.misses}.`,
    `Все четыре воспоминания возвращены в WLG Universe. До эфира 30 декабря готов!`,
  ].join('\n');
}
