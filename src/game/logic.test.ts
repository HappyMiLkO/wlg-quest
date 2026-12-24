import { describe, expect, it } from 'vitest';
import { HUB_MUSIC, TOTAL_ITEMS, TOTAL_SCREENS, ZONES } from './data';
import {
  ZONE_IDS,
  buildShareText,
  createProgress,
  elapsedMs,
  firstUnfinishedScreen,
  formatDuration,
  foundInZone,
  isGameComplete,
  isZoneComplete,
  itemsWord,
  nextHint,
  normalizeProgress,
  totalFound,
} from './logic';
import type { Progress } from './types';

function collectAll(zoneId: (typeof ZONE_IDS)[number]): Progress {
  const p = createProgress();
  p.found[zoneId] = ZONES.find((z) => z.id === zoneId)!.items.map((i) => i.id);
  return p;
}

describe('контент игры', () => {
  it('4 локации, по 5 экранов и 5–6 предметов, всего 20–24 предмета', () => {
    expect(ZONES).toHaveLength(4);
    expect(TOTAL_SCREENS).toBe(20);
    for (const zone of ZONES) {
      expect(zone.screens).toHaveLength(5);
      expect(zone.items.length).toBeGreaterThanOrEqual(5);
      expect(zone.items.length).toBeLessThanOrEqual(6);
      expect(zone.archive.length).toBeGreaterThan(0);
      expect(zone.memory.length).toBeGreaterThan(40);
      for (const screen of zone.screens) expect(screen.memory.length).toBeGreaterThan(20);
    }
    expect(TOTAL_ITEMS).toBeGreaterThanOrEqual(20);
    expect(TOTAL_ITEMS).toBeLessThanOrEqual(24);
  });

  it('у хаба и каждой локации свой включённый в сборку музыкальный трек', () => {
    const tracks = [HUB_MUSIC, ...ZONES.map((z) => z.music)];
    expect(new Set(tracks.map((m) => m.id)).size).toBe(ZONES.length + 1);
    for (const m of tracks) {
      expect(m.src).toBe(`assets/music/${m.id}.mp3`);
      expect(m.credit).toContain('пост');
    }
  });

  it('у каждого предмета есть экран, лор и корректные координаты', () => {
    for (const zone of ZONES) {
      const screenIds = new Set(zone.screens.map((s) => s.id));
      const ids = new Set<string>();
      for (const item of zone.items) {
        expect(screenIds.has(item.screen)).toBe(true);
        expect(ids.has(item.id)).toBe(false);
        ids.add(item.id);
        expect(item.lore.length).toBeGreaterThan(30);
        for (const rect of [item.hotspot, item.crop]) {
          expect(rect.x).toBeGreaterThanOrEqual(0);
          expect(rect.y).toBeGreaterThanOrEqual(0);
          expect(rect.w).toBeGreaterThan(0);
          expect(rect.h).toBeGreaterThan(0);
          expect(rect.x + rect.w).toBeLessThanOrEqual(100);
          expect(rect.y + rect.h).toBeLessThanOrEqual(100);
        }
      }
      for (const r of [zone.portal]) {
        expect(r.x + r.w).toBeLessThanOrEqual(100);
        expect(r.y + r.h).toBeLessThanOrEqual(100);
      }
    }
  });

  it('все экраны локации задействованы хотя бы одним предметом', () => {
    for (const zone of ZONES) {
      for (const screen of zone.screens) {
        expect(zone.items.some((i) => i.screen === screen.id)).toBe(true);
      }
    }
  });
});

describe('прогресс', () => {
  it('новая игра пустая', () => {
    const p = createProgress();
    expect(totalFound(p)).toBe(0);
    expect(isGameComplete(p)).toBe(false);
    for (const id of ZONE_IDS) expect(isZoneComplete(p, id)).toBe(false);
  });

  it('локация считается пройденной после сбора всех предметов', () => {
    const p = collectAll('aqua');
    expect(foundInZone(p, 'aqua')).toBe(6);
    expect(isZoneComplete(p, 'aqua')).toBe(true);
    expect(isZoneComplete(p, 'awards')).toBe(false);
    expect(isGameComplete(p)).toBe(false);
    expect(totalFound(p)).toBe(6);
  });

  it('игра завершена, когда пройдены все локации', () => {
    const p = createProgress();
    for (const id of ZONE_IDS) p.found[id] = ZONES.find((z) => z.id === id)!.items.map((i) => i.id);
    expect(isGameComplete(p)).toBe(true);
    expect(totalFound(p)).toBe(TOTAL_ITEMS);
  });

  it('normalizeProgress отбрасывает мусор и чужие id', () => {
    const p = normalizeProgress({
      found: { aqua: ['wet-slippers', 'wet-slippers', 'не-существует', 42], awards: 'oops' },
      hints: -5,
      misses: 3.9,
      startedAt: '123',
      finishedAt: 1700000000000,
      introSeen: 1,
      muted: 0,
    });
    expect(p.found.aqua).toEqual(['wet-slippers']);
    expect(p.found.awards).toEqual([]);
    expect(p.found.meetup).toEqual([]);
    expect(p.hints).toBe(0);
    expect(p.misses).toBe(3);
    expect(p.startedAt).toBeNull();
    expect(p.finishedAt).toBe(1700000000000);
    expect(p.introSeen).toBe(true);
    expect(p.muted).toBe(false);
  });

  it('normalizeProgress переживает null и мусор', () => {
    expect(normalizeProgress(null)).toEqual(createProgress());
    expect(normalizeProgress('строка')).toEqual(createProgress());
    expect(normalizeProgress(undefined)).toEqual(createProgress());
  });
});

describe('подсказки', () => {
  it('сначала подсказывает предмет в текущей комнате', () => {
    const p = createProgress();
    const h = nextHint(p, 'aqua', 'room');
    expect(h).not.toBeNull();
    expect(h!.screenId).toBe('room');
    expect(h!.otherScreen).toBe(false);
  });

  it('если в текущей комнате пусто — ведёт в другую', () => {
    const p = createProgress();
    p.found.aqua = ['wet-monitor', 'heart-mug'];
    const h = nextHint(p, 'aqua', 'room');
    expect(h).not.toBeNull();
    expect(h!.screenId).not.toBe('room');
    expect(h!.otherScreen).toBe(true);
  });

  it('в пройденной локации подсказки нет', () => {
    const p = collectAll('meetup');
    expect(nextHint(p, 'meetup', null)).toBeNull();
  });

  it('firstUnfinishedScreen открывает комнату с ненайденным предметом', () => {
    const p = createProgress();
    expect(firstUnfinishedScreen(p, 'birthday')).toBe('living');
    p.found.birthday = ['neon-heart', 'heart-cake', 'clown-mug'];
    expect(firstUnfinishedScreen(p, 'birthday')).toBe('gifts');
    for (const id of ZONE_IDS) p.found[id] = ZONES.find((z) => z.id === id)!.items.map((i) => i.id);
    expect(firstUnfinishedScreen(p, 'birthday')).toBe('living');
  });
});

describe('время и текст', () => {
  it('форматирует длительность', () => {
    expect(formatDuration(0)).toBe('0 с');
    expect(formatDuration(42_000)).toBe('42 с');
    expect(formatDuration(125_000)).toBe('2 мин 05 с');
  });

  it('elapsedMs учитывает завершение игры', () => {
    const p = createProgress();
    p.startedAt = 1000;
    expect(elapsedMs(p, 61_000)).toBe(60_000);
    p.finishedAt = 31_000;
    expect(elapsedMs(p, 999_999)).toBe(30_000);
  });

  it('склоняет слово «предмет»', () => {
    expect(itemsWord(1)).toBe('предмет');
    expect(itemsWord(2)).toBe('предмета');
    expect(itemsWord(5)).toBe('предметов');
    expect(itemsWord(24)).toBe('предмета');
  });

  it('собирает текст для шаринга', () => {
    const p = collectAll('aqua');
    p.startedAt = 0;
    p.finishedAt = 95_000;
    const text = buildShareText(p, 999_999);
    expect(text).toContain('6/24');
    expect(text).toContain('1 мин 35 с');
  });
});
