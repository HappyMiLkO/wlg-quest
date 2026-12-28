// Скриншоты и smoke-тест интерфейса v7 в headless Chrome (playwright-core).
// Запуск: node tools/shots.mjs [папка_для_скриншотов]
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const outDir = process.argv[2] || 'C:\\Users\\gunno\\AppData\\Local\\Temp\\opencode\\wlg_shots';
fs.mkdirSync(outDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.php': 'application/json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json',
};

const mockLeaderboard = new Map();

const rankEntries = (a, b) =>
  a.timeMs - b.timeMs ||
  a.hints - b.hints ||
  a.misses - b.misses ||
  String(a.date).localeCompare(String(b.date)) ||
  a.nickname.localeCompare(b.nickname);

const mockNickKey = (nickname) =>
  String(nickname).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/api/leaderboard.php') {
    // В статическом предпросмотре PHP нет — мини-заглушка API в памяти,
    // повторяющая контракт public/api/leaderboard.php (GET/POST, дедуп по id и нику).
    const json = (status, payload) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(payload));
    };
    if (req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          const e = JSON.parse(body);
          if (
            !/^[A-Za-z0-9_-]{8,64}$/.test(String(e.id)) ||
            typeof e.nickname !== 'string' ||
            Array.from(e.nickname).length < 2 ||
            !Number.isFinite(e.timeMs) ||
            e.total !== 36 ||
            e.found !== 36
          ) {
            return json(422, { ok: false, error: 'invalid_entry' });
          }
          if (mockLeaderboard.has(e.id)) {
            return json(200, {
              ok: true,
              saved: true,
              duplicate: true,
              keptBetter: false,
              entry: mockLeaderboard.get(e.id),
            });
          }
          const key = mockNickKey(e.nickname);
          const entries = [...mockLeaderboard.values()].sort(rankEntries);
          const sameNick = entries.find((x) => mockNickKey(x.nickname) === key) ?? null;
          if (sameNick && rankEntries(e, sameNick) >= 0) {
            return json(200, { ok: true, saved: false, duplicate: false, keptBetter: true, entry: sameNick });
          }
          for (const [id, x] of [...mockLeaderboard]) {
            if (mockNickKey(x.nickname) === key) mockLeaderboard.delete(id);
          }
          mockLeaderboard.set(e.id, e);
          return json(200, { ok: true, saved: true, duplicate: false, keptBetter: false, entry: e });
        } catch {
          return json(400, { ok: false, error: 'invalid_json' });
        }
      });
      return;
    }
    const entries = [...mockLeaderboard.values()].sort(rankEntries);
    return json(200, { ok: true, total: entries.length, entries: entries.slice(0, 50) });
  }
  let file = path.join(dist, urlPath === '/' ? 'index.html' : urlPath);
  if (!file.startsWith(dist)) {
    res.writeHead(403).end();
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(4173, '127.0.0.1', resolve));

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});

const problems = [];
async function newPage(viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: 'ru-RU' });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  return { ctx, page };
}

async function shot(page, name) {
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  console.log('shot', name);
}

async function waitImages(page) {
  await page.waitForFunction(
    () => Array.from(document.querySelectorAll('img')).every((i) => i.complete && i.naturalWidth > 0),
    null,
    { timeout: 15000 },
  ).catch(() => {});
  await page.waitForTimeout(350);
}

/** Обязательное окно никнейма при входе (если ещё не сохранён). */
async function passNickname(page, nick = 'Дед Мороз') {
  const input = page.locator('#nick-input');
  if ((await input.count()) === 0) return;
  await input.fill(nick);
  await page.getByRole('button', { name: 'Войти в квартиру' }).click();
  await page.waitForTimeout(450);
}

/** Пролистать интро до конца (3 слайда) и войти в хаб. */
async function finishIntro(page) {
  for (let i = 0; i < 8; i++) {
    const go = page.getByRole('button', { name: /Погнали/ });
    if (await go.count()) {
      await go.click();
      await waitImages(page);
      return;
    }
    const next = page.getByRole('button', { name: 'Далее' });
    if ((await next.count()) === 0) break;
    await next.click();
    await page.waitForTimeout(200);
  }
  throw new Error('intro: не найдена кнопка «Погнали»');
}

/** Войти в локацию с хаба по номеру слота и закрыть карточку воспоминания. */
async function enterZoneFromHub(page, index) {
  await page.locator('.museum-slot').nth(index).click();
  await waitImages(page);
  await page.getByRole('button', { name: /Войти в воспоминание/ }).click();
  await waitImages(page);
  await page.waitForTimeout(300);
}

/** Пройти текущую локацию целиком до окна завершения. */
async function completeCurrentZone(page) {
  for (let guard = 0; guard < 40; guard++) {
    if (await page.locator('.complete-modal').count()) return;
    const hotspot = page.locator('.hotspot:not(.is-hint)').first();
    if (await hotspot.count()) {
      await hotspot.click({ force: true });
      await page.getByRole('button', { name: /Забрать в коллекцию/ }).click();
      await page.waitForTimeout(160);
      continue;
    }
    const tabs = page.locator('.room-tab');
    const n = await tabs.count();
    let moved = false;
    for (let i = 0; i < n; i++) {
      const cls = (await tabs.nth(i).getAttribute('class')) || '';
      if (!cls.includes('is-done') && !cls.includes('is-active')) {
        await tabs.nth(i).click();
        await page.waitForTimeout(200);
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }
  throw new Error('zone: окно завершения локации не появилось');
}

const url = 'http://127.0.0.1:4173/';

// ---------------- Desktop ----------------
{
  const { ctx, page } = await newPage({ width: 1440, height: 900 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await waitImages(page);
  await shot(page, '01-nickname-required');

  await passNickname(page);
  await shot(page, '01b-title');

  await page.getByRole('button', { name: /Начать расследование/ }).click();
  await shot(page, '02-intro');
  await page.getByRole('button', { name: 'Далее' }).click();
  await shot(page, '02b-intro-zones');
  await page.getByRole('button', { name: 'Далее' }).click();
  await finishIntro(page);
  await shot(page, '03-hub');

  // Локация 1 (Аквапарк): карточка воспоминания, предмет, подсказка, завершение
  await page.locator('.museum-slot').first().click();
  await waitImages(page);
  await shot(page, '04-zone-memory');
  await page.getByRole('button', { name: /Войти в воспоминание/ }).click();
  await waitImages(page);
  await shot(page, '04b-zone-aqua');

  await page.locator('.hotspot').first().click({ force: true });
  await waitImages(page);
  await shot(page, '05-item-card');
  await page.getByRole('button', { name: /Забрать в коллекцию/ }).click();
  await shot(page, '06-zone-after-item');

  await page.getByRole('button', { name: /Подсказка/ }).click();
  await waitImages(page);
  await shot(page, '07-hint');

  await completeCurrentZone(page);
  await waitImages(page);
  await shot(page, '08-zone-complete');

  await page.locator('.complete-modal .btn-primary').click();
  await waitImages(page);
  await shot(page, '09-hub-one-done');

  // Пасхалка в хабе
  await page.locator('.hotspot').first().click({ force: true });
  await shot(page, '10-hub-egg');

  // Справка
  await page.getByRole('button', { name: 'Как играть' }).click();
  await shot(page, '11-help');
  await page.keyboard.press('Escape');

  // Таблица лидеров (в предпросмотре без PHP — локальный fallback)
  await page.locator('button[aria-label="Таблица лидеров"]').click();
  await page.waitForTimeout(700);
  await shot(page, '11b-leaderboard');
  await page.getByRole('button', { name: 'Закрыть таблицу' }).click();

  // Остальные локации: 2–4, затем новые 5 (стримхата) и 6 (ретро)
  for (let index = 1; index <= 5; index++) {
    await enterZoneFromHub(page, index);
    if (index === 4) {
      await shot(page, '12-stream-zone');
    } else if (index === 5) {
      await shot(page, '12-retro-zone');
    }
    await completeCurrentZone(page);
    if (index === 4) await shot(page, '12b-stream-complete');
    if (index === 5) await shot(page, '12c-retro-complete');
    if (index < 5) {
      await page.locator('.complete-modal .btn-primary').click();
      await page.waitForTimeout(300);
    }
  }

  // Финал: автоотправка в таблицу (локальный fallback в предпросмотре)
  await page.getByRole('button', { name: 'Выйти в эфир' }).click();
  await waitImages(page);
  await page.waitForTimeout(900);
  await shot(page, '13-finale');
  await page.evaluate(() => {
    const el = document.querySelector('.finale');
    if (el) el.scrollTop = el.scrollHeight;
  });
  await shot(page, '13b-finale-bottom');

  await page.locator('.finale-actions button', { hasText: 'Таблица лидеров' }).click();
  await page.waitForTimeout(700);
  await shot(page, '14-leaderboard-finale');
  await page.getByRole('button', { name: 'Закрыть таблицу' }).click();

  await page.locator('.finale-actions button', { hasText: 'Архивные кадры' }).click();
  await waitImages(page);
  await shot(page, '15-archive');
  await page.keyboard.press('Escape');

  // Перезагрузка: прогресс и ник сохранены, обязательного окна ника больше нет
  await page.reload({ waitUntil: 'networkidle' });
  await waitImages(page);
  await shot(page, '16-title-saved');
  if ((await page.locator('#nick-input').count()) > 0) problems.push('nickname: обязательное окно показано повторно после сохранения');
  await ctx.close();
}

// ---------------- Mobile ----------------
{
  const { ctx, page } = await newPage({ width: 390, height: 844 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await waitImages(page);
  await shot(page, '20-m-nickname');
  await passNickname(page, 'Кошка');
  await shot(page, '21-m-title');
  await page.getByRole('button', { name: /Начать расследование/ }).click();
  await shot(page, '21b-m-intro');
  await finishIntro(page);
  await shot(page, '22-m-hub');

  await page.locator('button[aria-label="Таблица лидеров"]').click();
  await page.waitForTimeout(700);
  await shot(page, '23-m-leaderboard');
  await page.getByRole('button', { name: 'Закрыть таблицу' }).click();

  await page.locator('.museum-slot').nth(4).click();
  await waitImages(page);
  await shot(page, '24-m-stream-memory');
  await page.getByRole('button', { name: /Войти в воспоминание/ }).click();
  await waitImages(page);
  await page.waitForTimeout(300);
  await shot(page, '25-m-stream-zone');
  await page.locator('.hotspot').first().click({ force: true });
  await waitImages(page);
  await shot(page, '26-m-item-card');
  await page.getByRole('button', { name: /Забрать в коллекцию/ }).click();
  await page.getByRole('button', { name: /Подсказка/ }).click();
  await shot(page, '27-m-hint');
  await ctx.close();
}

// ---------------- Landscape phone ----------------
{
  const { ctx, page } = await newPage({ width: 844, height: 390 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await waitImages(page);
  await passNickname(page);
  await page.getByRole('button', { name: /Начать расследование/ }).click();
  await finishIntro(page);
  await page.waitForTimeout(300);
  await shot(page, '30-phone-landscape-hub');
  await page.locator('.museum-slot').nth(5).click();
  await waitImages(page);
  await page.getByRole('button', { name: /Войти в воспоминание/ }).click();
  await waitImages(page);
  await page.waitForTimeout(300);
  await shot(page, '31-phone-landscape-zone');
  await ctx.close();
}

// ---------------- Арт-правки v8: 3–4 комнаты, реалистичные предметы ----------------
{
  const { ctx, page } = await newPage({ width: 1440, height: 900 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await waitImages(page);
  await passNickname(page);
  await page.getByRole('button', { name: /Начать расследование/ }).click();
  await finishIntro(page);

  await enterZoneFromHub(page, 0);
  await page.locator('.room-tab', { hasText: 'Ванная' }).click();
  await waitImages(page);
  await shot(page, '32-aqua-bath');
  await page.locator('.room-tab', { hasText: 'Комната' }).click();
  await waitImages(page);
  await shot(page, '33-aqua-room');
  await page.locator('button[aria-label="Вернуться в WLG Universe"]').click();
  await waitImages(page);

  await enterZoneFromHub(page, 1);
  await page.locator('.room-tab', { hasText: 'Фойе' }).click();
  await waitImages(page);
  await shot(page, '34-awards-foyer');
  await page.locator('.room-tab', { hasText: 'Склад наград' }).click();
  await waitImages(page);
  await shot(page, '35-awards-vault');
  await page.locator('button[aria-label="Вернуться в WLG Universe"]').click();
  await waitImages(page);

  await enterZoneFromHub(page, 2);
  await page.locator('.room-tab', { hasText: 'Лаунж' }).click();
  await waitImages(page);
  await shot(page, '36-meetup-lounge');
  await page.locator('.room-tab', { hasText: 'Главный зал' }).click();
  await waitImages(page);
  await shot(page, '37-meetup-hall');
  await page.locator('button[aria-label="Вернуться в WLG Universe"]').click();
  await waitImages(page);

  await enterZoneFromHub(page, 3);
  await shot(page, '38-birthday-living');
  await page.locator('.room-tab', { hasText: 'Праздничный стол' }).click();
  await waitImages(page);
  await shot(page, '39-birthday-kitchen');
  await page.locator('button[aria-label="Вернуться в WLG Universe"]').click();
  await waitImages(page);

  await enterZoneFromHub(page, 4);
  await page.locator('.room-tab', { hasText: 'Санузел' }).click();
  await waitImages(page);
  await shot(page, '40-stream-bath');
  await page.locator('.room-tab', { hasText: 'Стрим-уголок' }).click();
  await waitImages(page);
  await shot(page, '41-stream-desk');
  await page.locator('button[aria-label="Вернуться в WLG Universe"]').click();
  await waitImages(page);

  await enterZoneFromHub(page, 5);
  await shot(page, '42-retro-living');
  await page.locator('.room-tab', { hasText: 'Библиотека' }).click();
  await waitImages(page);
  await shot(page, '43-retro-shelf');
  await ctx.close();
}

await browser.close();
server.close();

if (problems.length) {
  console.log('PROBLEMS:');
  for (const p of [...new Set(problems)]) console.log(' -', p);
  process.exitCode = 1;
} else {
  console.log('no console/page errors');
}
