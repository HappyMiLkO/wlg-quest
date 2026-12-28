import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HUB_MUSIC, TITLE_MUSIC, TOTAL_ITEMS, TOTAL_SCREENS, ZONES } from './data';
import {
  ONLINE_API_URL,
  getLeaderboard,
  loadLocalEntries,
  resolveApiUrl,
  submitScore,
  syncLocalEntries,
} from './leaderboard';
import {
  ZONE_IDS,
  buildLeaderboardEntry,
  buildShareText,
  createProgress,
  elapsedMs,
  firstUnfinishedScreen,
  formatDuration,
  foundInZone,
  isGameComplete,
  isNicknameBlocked,
  isValidNickname,
  isZoneComplete,
  itemsWord,
  memoriesWord,
  mergeLeaderboard,
  nextHint,
  normalizeNickname,
  normalizeProgress,
  sanitizeEntry,
  sortLeaderboard,
  totalFound,
  zonesWord,
} from './logic';
import type { LeaderboardEntry, Progress } from './types';

function collectAll(zoneId: (typeof ZONE_IDS)[number]): Progress {
  const p = createProgress();
  p.found[zoneId] = ZONES.find((z) => z.id === zoneId)!.items.map((i) => i.id);
  return p;
}

function completeGame(): Progress {
  const p = createProgress(false, 'Дед Мороз');
  for (const id of ZONE_IDS) p.found[id] = ZONES.find((z) => z.id === id)!.items.map((i) => i.id);
  p.startedAt = 10_000;
  p.finishedAt = 130_000;
  return p;
}

describe('контент игры v8', () => {
  it('6 локаций, по 3–4 комнаты и 6 предметов, всего 22 комнаты и 36 предметов', () => {
    expect(ZONES).toHaveLength(6);
    expect(TOTAL_SCREENS).toBe(22);
    expect(TOTAL_ITEMS).toBe(36);
    expect(new Set(ZONES.map((z) => z.id)).size).toBe(6);
    expect(ZONES.map((z) => z.number)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const zone of ZONES) {
      expect(zone.screens.length).toBeGreaterThanOrEqual(3);
      expect(zone.screens.length).toBeLessThanOrEqual(4);
      expect(zone.items).toHaveLength(6);
      expect(zone.archive.length).toBeGreaterThan(0);
      expect(zone.memory.length).toBeGreaterThan(40);
      for (const screen of zone.screens) expect(screen.memory.length).toBeGreaterThan(20);
    }
  });

  it('есть зоны «Новогодняя стримхата» и ретро-министримхата', () => {
    const stream = ZONES.find((z) => z.id === 'stream')!;
    const retro = ZONES.find((z) => z.id === 'retro')!;
    expect(stream.title).toContain('В гостях у деда');
    expect(stream.date).toContain('10–14 декабря 2025');
    expect(stream.screens.map((s) => s.id)).toEqual(['hall', 'kitchen', 'bath', 'desk']);
    expect(retro.title).toContain('Вперёд в прошлое');
    expect(retro.date).toContain('2–11 января 2026');
    expect(retro.screens.map((s) => s.id)).toEqual(['living', 'pc', 'shelf']);
  });

  it('у хаба, титула и каждой локации свой включённый в сборку музыкальный трек', () => {
    const tracks = [HUB_MUSIC, TITLE_MUSIC, ...ZONES.map((z) => z.music)];
    expect(tracks).toHaveLength(ZONES.length + 2);
    expect(new Set(tracks.map((m) => m.id)).size).toBe(ZONES.length + 2);
    for (const m of tracks) {
      expect(m.src).toBe(`assets/music/${m.id}.mp3`);
      const original = m.credit.includes('Оригинальная');
      expect(original || m.credit.includes('пост')).toBe(true);
    }
    // звук не только из клипов: как минимум три оригинальные темы
    expect(tracks.filter((m) => m.credit.includes('Оригинальная')).length).toBeGreaterThanOrEqual(3);
    expect(TITLE_MUSIC.src).toBe('assets/music/title.mp3');
  });

  it('у каждого предмета есть экран, лор и корректные координаты', () => {
    const allIds = new Set<string>();
    for (const zone of ZONES) {
      const screenIds = new Set(zone.screens.map((s) => s.id));
      const ids = new Set<string>();
      for (const item of zone.items) {
        expect(screenIds.has(item.screen)).toBe(true);
        expect(ids.has(item.id)).toBe(false);
        expect(allIds.has(item.id)).toBe(false);
        ids.add(item.id);
        allIds.add(item.id);
        expect(item.lore.length).toBeGreaterThan(30);
        expect(item.artSrc).toMatch(/^assets\/items\/[a-z0-9._/-]+$/);
        expect(['normal', 'screen', 'multiply']).toContain(item.artBlend);
        for (const rect of [item.hotspot, item.crop, item.art]) {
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
    expect(allIds.size).toBe(TOTAL_ITEMS);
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
  it('новая игра пустая и без ника', () => {
    const p = createProgress();
    expect(totalFound(p)).toBe(0);
    expect(isGameComplete(p)).toBe(false);
    expect(p.nickname).toBe('');
    expect(p.submittedAt).toBeNull();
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

  it('игра завершена, когда пройдены все шесть локаций', () => {
    const p = completeGame();
    expect(isGameComplete(p)).toBe(true);
    expect(totalFound(p)).toBe(TOTAL_ITEMS);
    expect(totalFound(p)).toBe(36);
  });

  it('normalizeProgress отбрасывает мусор и чужие id', () => {
    const p = normalizeProgress({
      found: {
        aqua: ['wet-slippers', 'wet-slippers', 'не-существует', 42],
        awards: 'oops',
        stream: ['snowman', 'ghost-item'],
        retro: ['sega-cartridge'],
      },
      hints: -5,
      misses: 3.9,
      startedAt: '123',
      finishedAt: 1700000000000,
      introSeen: 1,
      muted: 0,
      nickname: '  <b>Дед\tМороз</b>  ',
      submittedAt: 'nope',
    });
    expect(p.found.aqua).toEqual(['wet-slippers']);
    expect(p.found.awards).toEqual([]);
    expect(p.found.meetup).toEqual([]);
    expect(p.found.stream).toEqual(['snowman']);
    expect(p.found.retro).toEqual(['sega-cartridge']);
    expect(p.hints).toBe(0);
    expect(p.misses).toBe(3);
    expect(p.startedAt).toBeNull();
    expect(p.finishedAt).toBe(1700000000000);
    expect(p.introSeen).toBe(true);
    expect(p.muted).toBe(false);
    expect(p.nickname).toBe('bДед Мороз/b');
    expect(p.submittedAt).toBeNull();
  });

  it('normalizeProgress переживает null, мусор и старые сохранения без ника', () => {
    expect(normalizeProgress(null)).toEqual(createProgress());
    expect(normalizeProgress('строка')).toEqual(createProgress());
    expect(normalizeProgress(undefined)).toEqual(createProgress());
    const legacy = normalizeProgress({ found: { aqua: ['wet-slippers'] }, hints: 2 });
    expect(legacy.nickname).toBe('');
    expect(legacy.submittedAt).toBeNull();
  });

  it('никнейм: санитайз, длина 2–20 и сохранение в прогрессе', () => {
    expect(normalizeNickname('  Дед   Мороз ')).toBe('Дед Мороз');
    expect(normalizeNickname('Кошка\u0000\u200b 🐱')).toBe('Кошка 🐱');
    expect(Array.from(normalizeNickname('а'.repeat(40)))).toHaveLength(20);
    expect(normalizeNickname(42)).toBe('');
    expect(isValidNickname('Я')).toBe(false);
    expect(isValidNickname('Дед')).toBe(true);
    expect(isValidNickname('   ')).toBe(false);
    expect(createProgress(false, '  Кошка ').nickname).toBe('Кошка');
    expect(createProgress(true, 'x').nickname).toBe('x'.slice(0, 20));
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
    p.found.birthday = ['fanart-frame', 'neon-heart', 'heart-cake', 'clown-mug', 'sword-cupcake'];
    expect(firstUnfinishedScreen(p, 'birthday')).toBe('nostalgia');
    for (const id of ZONE_IDS) p.found[id] = ZONES.find((z) => z.id === id)!.items.map((i) => i.id);
    expect(firstUnfinishedScreen(p, 'birthday')).toBe('living');
  });
});

describe('время, тексты и шаринг', () => {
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

  it('склоняет слова «предмет», «локация», «воспоминание»', () => {
    expect(itemsWord(1)).toBe('предмет');
    expect(itemsWord(2)).toBe('предмета');
    expect(itemsWord(5)).toBe('предметов');
    expect(itemsWord(6)).toBe('предметов');
    expect(itemsWord(36)).toBe('предметов');
    expect(zonesWord(6)).toBe('локаций');
    expect(memoriesWord(6)).toBe('воспоминаний');
  });

  it('собирает текст для шаринга с ником, 6 локациями и 36 предметами', () => {
    const p = completeGame();
    p.hints = 2;
    p.misses = 4;
    const text = buildShareText(p, 999_999);
    expect(text).toContain('Игрок Дед Мороз');
    expect(text).toContain('36/36');
    expect(text).toContain('2 мин 00 с');
    expect(text).toContain('подсказок: 2');
    expect(text).toContain('промахов: 4');
    expect(text).toContain('Все 6 воспоминаний');
    const anon = buildShareText(collectAll('aqua'), 999_999);
    expect(anon).not.toContain('Игрок');
    expect(anon).toContain('6/36');
  });
});

describe('таблица лидеров', () => {
  const base: LeaderboardEntry = {
    id: 'run-10000-130000',
    nickname: 'Дед Мороз',
    timeMs: 120_000,
    hints: 2,
    misses: 5,
    found: 36,
    total: 36,
    date: '2026-12-30T12:00:00.000Z',
  };

  it('buildLeaderboardEntry появляется только после полного прохождения с ником', () => {
    const p = collectAll('aqua');
    expect(buildLeaderboardEntry(p, 999_999)).toBeNull();
    const done = completeGame();
    done.nickname = '';
    expect(buildLeaderboardEntry(done, 999_999)).toBeNull();
    done.nickname = ' Дед Мороз ';
    done.hints = 2;
    done.misses = 5;
    const e = buildLeaderboardEntry(done, 999_999)!;
    expect(e).toEqual({ ...base, timeMs: 120_000, date: new Date(130_000).toISOString() });
  });

  it('sanitizeEntry отбрасывает невалидные записи', () => {
    expect(sanitizeEntry(base)).toEqual(base);
    expect(sanitizeEntry({ ...base, local: true })).toEqual({ ...base, local: true });
    expect(sanitizeEntry({ ...base, id: 'bad' })).toBeNull();
    expect(sanitizeEntry({ ...base, nickname: 'Я' })).toBeNull();
    expect(sanitizeEntry({ ...base, timeMs: 10 })).toBeNull();
    expect(sanitizeEntry({ ...base, timeMs: Number.NaN })).toBeNull();
    expect(sanitizeEntry({ ...base, hints: -1 })).toBeNull();
    expect(sanitizeEntry({ ...base, misses: -1 })).toBeNull();
    expect(sanitizeEntry(null)).toBeNull();
    expect(sanitizeEntry('oops')).toBeNull();
  });

  it('sortLeaderboard сортирует по времени, подсказкам, промахам, дате и нику', () => {
    const slow = { ...base, id: 'run-00000001', timeMs: 150_000 };
    const fastManyHints = { ...base, id: 'run-00000002', timeMs: 90_000, hints: 5 };
    const fastFewHints = { ...base, id: 'run-00000003', timeMs: 90_000, hints: 1, misses: 9 };
    const fastFewHintsLessMiss = { ...base, id: 'run-00000004', timeMs: 90_000, hints: 1, misses: 2 };
    const sorted = sortLeaderboard([slow, fastManyHints, fastFewHints, fastFewHintsLessMiss]);
    expect(sorted.map((e) => e.id)).toEqual([
      'run-00000004',
      'run-00000003',
      'run-00000002',
      'run-00000001',
    ]);
  });

  it('mergeLeaderboard склеивает списки без дублей по id', () => {
    const a = { ...base, id: 'run-00000001', nickname: 'Первый' };
    const b = { ...base, id: 'run-00000001', nickname: 'Дубль' };
    const c = { ...base, id: 'run-00000002', nickname: 'Второй', timeMs: 100_000 };
    const merged = mergeLeaderboard([b], [a, c]);
    expect(merged).toHaveLength(2);
    expect(merged[0].nickname).toBe('Второй');
    expect(merged.find((e) => e.id === a.id)!.nickname).toBe('Дубль');
  });

  it('без localStorage и сервера лидерборд работает как локальный fallback', async () => {
    expect(loadLocalEntries()).toEqual([]);
    const res = await getLeaderboard();
    expect(res).toEqual({ entries: [], source: 'local', total: 0 });
    const submitted = await submitScore(base);
    expect(submitted.source).toBe('local');
    expect(submitted.savedLocal).toBe(true);
    expect(submitted.keptBetter).toBe(false);
    expect(submitted.entry.local).toBe(true);
  });

  it('адрес API: основной сайт и локальный предпросмотр — относительный, зеркало — общий сервер', () => {
    expect(
      resolveApiUrl({ baseURI: 'https://happymilko.site/games/wlgquest/', hostname: 'happymilko.site' }),
    ).toBe('https://happymilko.site/games/wlgquest/api/leaderboard.php');
    expect(resolveApiUrl({ baseURI: 'http://127.0.0.1:4173/', hostname: '127.0.0.1' })).toBe(
      'http://127.0.0.1:4173/api/leaderboard.php',
    );
    expect(resolveApiUrl({ baseURI: 'https://happymilko.github.io/wlg-quest/', hostname: 'happymilko.github.io' })).toBe(
      ONLINE_API_URL,
    );
  });

  it('фильтр ников отсекает мат, но не обычные имена', () => {
    expect(isNicknameBlocked('Дед Мороз')).toBe(false);
    expect(isValidNickname('Хулиган')).toBe(true);
    expect(isNicknameBlocked('Блядский ник')).toBe(true);
    expect(isValidNickname('Блядский ник')).toBe(false);
  });
});

describe('онлайн-таблица: сервер и офлайн-очередь', () => {
  const base: LeaderboardEntry = {
    id: 'run-10000-130000',
    nickname: 'Дед Мороз',
    timeMs: 120_000,
    hints: 2,
    misses: 5,
    found: 36,
    total: 36,
    date: '2026-12-30T12:00:00.000Z',
  };
  const g = globalThis as Record<string, unknown>;
  const store = new Map<string, string>();
  const fakeLocalStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  let prev: Record<string, unknown> = {};

  beforeEach(() => {
    store.clear();
    prev = { localStorage: g.localStorage, document: g.document, location: g.location, fetch: g.fetch };
    Object.defineProperty(g, 'localStorage', { value: fakeLocalStorage, configurable: true, writable: true });
    g.document = { baseURI: 'https://happymilko.site/games/wlgquest/' };
    g.location = { hostname: 'happymilko.site' };
  });

  afterEach(() => {
    for (const key of ['localStorage', 'document', 'location', 'fetch']) {
      if (prev[key] === undefined) delete g[key];
      else g[key] = prev[key];
    }
  });

  it('офлайн-результат копится локально и досылается при появлении сервера', async () => {
    g.fetch = async () => {
      throw new Error('offline');
    };
    const offline = await submitScore(base);
    expect(offline).toMatchObject({ source: 'local', savedLocal: true, keptBetter: false });
    expect(offline.entry.local).toBe(true);
    expect(loadLocalEntries()).toHaveLength(1);

    const posted: LeaderboardEntry[] = [];
    g.fetch = async (_url: unknown, init?: RequestInit) => {
      const e = JSON.parse(String(init?.body)) as LeaderboardEntry;
      posted.push(e);
      return { ok: true, status: 200, json: async () => ({ ok: true, saved: true, keptBetter: false, entry: e }) };
    };
    expect(await syncLocalEntries()).toBe(1);
    expect(posted.map((e) => e.id)).toEqual([base.id]);
    expect(loadLocalEntries()).toEqual([]);
  });

  it('если на сервере уже есть результат получше, возвращается он и локально не дублируется', async () => {
    const better: LeaderboardEntry = { ...base, id: 'run-better-1', timeMs: 90_000 };
    g.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, saved: false, keptBetter: true, entry: better }),
    });
    const res = await submitScore({ ...base, id: 'run-worse-1', timeMs: 200_000 });
    expect(res.source).toBe('server');
    expect(res.keptBetter).toBe(true);
    expect(res.entry.id).toBe(better.id);
    expect(res.savedLocal).toBe(false);
    expect(loadLocalEntries()).toEqual([]);
  });

  it('getLeaderboard берёт общий зачёт с сервера и сообщает число участников', async () => {
    g.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, total: 7, entries: [base] }),
    });
    const res = await getLeaderboard();
    expect(res.source).toBe('server');
    expect(res.total).toBe(7);
    expect(res.entries.map((e) => e.id)).toEqual([base.id]);
  });
});
