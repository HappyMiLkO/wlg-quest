// Быстрый smoke-тест опубликованной игры v8: node tools/live_check.mjs [url]
import { chromium } from 'playwright-core';

const url = process.argv[2] || 'https://happymilko.site/games/wlgquest/';
const staticHost = /\.github\.io$|githubusercontent\.com$/i.test(new URL(url).hostname);
const shotsDir = 'C:\\Users\\gunno\\AppData\\Local\\Temp\\opencode\\wlg_shots';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ru-RU' });
const page = await ctx.newPage();
const problems = [];
const requests = [];
const api = [];
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  const text = m.text();
  const loc = m.location?.()?.url || '';
  // Ожидаемый 422 (намеренно невалидный POST) — не ошибка игры.
  if (loc.includes('leaderboard.php') && /422/.test(text)) return;
  problems.push(`console: ${text}`);
});
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('response', (r) => {
  const u = r.url();
  const status = r.status();
  if (u.includes('leaderboard.php')) {
    // Намеренно невалидный POST (422) — не ошибка игры.
    if (status === 422) return;
  }
  if (status >= 400 && !/favicon\.ico$/.test(u)) problems.push(`http ${status}: ${u}`);
  if (/\.(mp3|ogg|m4a)(\?|$)/.test(u)) requests.push(`${status} ${u.split('/').pop()}`);
  if (u.includes('leaderboard.php')) api.push(`${r.request().method()} ${status} ${u.split('/').pop()}`);
});

await page.goto(url, { waitUntil: 'networkidle' });

// 1) Обязательное окно никнейма при входе
const nickInput = page.locator('#nick-input');
const hasNickModal = (await nickInput.count()) > 0;
if (!hasNickModal) problems.push('nickname: окно ввода ника не появилось при входе');
if (hasNickModal) {
  await nickInput.fill('Проверка WLG');
  await page.getByRole('button', { name: 'Войти в квартиру' }).click();
  await page.waitForTimeout(500);
}
await page.screenshot({ path: `${shotsDir}\\live-title.png` });

// 2) Интро → хаб (6 порталов)
await page.getByRole('button', { name: /Начать расследование/ }).click();
await page.waitForTimeout(350);
await page.getByRole('button', { name: 'Пропустить' }).click();
await page.waitForTimeout(1500);
const hub = await page.evaluate(() => ({
  portals: document.querySelectorAll('.portal').length,
  museumSlots: document.querySelectorAll('.museum-slot').length,
  titleHasNick: document.body.innerText.includes('Проверка WLG'),
}));
if (hub.portals !== 6) problems.push(`hub: порталов ${hub.portals}, ожидалось 6`);
if (hub.museumSlots !== 6) problems.push(`hub: слотов музея ${hub.museumSlots}, ожидалось 6`);
await page.screenshot({ path: `${shotsDir}\\live-hub.png` });

// 3) Новая зона «Новогодняя стримхата» (5-я) → воспоминание → комната → подсказка
await page.locator('.museum-slot').nth(4).click();
await page.waitForTimeout(700);
const memoryCard = await page.locator('.memory-card, .modal').count();
const memoryKicker = (await page.locator('.memory-overlay .kicker').textContent().catch(() => '')) || '';
if (!memoryKicker.includes('из 6')) problems.push(`zone: кикер воспоминания без «из 6»: ${memoryKicker}`);
await page.screenshot({ path: `${shotsDir}\\live-stream-memory.png` });
await page.getByRole('button', { name: /Войти в воспоминание/ }).click();
await page.waitForTimeout(1500);
await page.getByRole('button', { name: /Подсказка/ }).click();
await page.waitForTimeout(600);
const zone = await page.evaluate(() => ({
  hotspot: document.querySelectorAll('.hotspot').length,
  rooms: document.querySelectorAll('.room-tab').length,
  memoryStrip: document.querySelector('.memory-strip')?.textContent || '',
}));
if (zone.hotspot < 1) problems.push('zone: нет хотспотов на сцене');
if (zone.rooms < 3 || zone.rooms > 4) problems.push(`zone: комнат ${zone.rooms}, ожидалось 3–4`);
if (memoryCard === 0) problems.push('zone: карточка воспоминания не появилась');
await page.screenshot({ path: `${shotsDir}\\live-stream-zone.png` });

// 4) Таблица лидеров из шапки
await page.locator('button[aria-label="Таблица лидеров"]').click();
await page.waitForTimeout(1200);
const lb = await page.evaluate(() => ({
  source: document.querySelector('.lb-source')?.textContent || '',
  state: document.querySelector('.lb-state')?.textContent || '',
  hasTable: Boolean(document.querySelector('.lb-table')),
}));
if (!lb.source) problems.push('leaderboard: не показан источник таблицы');
if (lb.source.includes('Локальный')) problems.push(`leaderboard: общий зачёт не загрузился (${lb.source})`);
if (!lb.hasTable && !lb.state) problems.push('leaderboard: нет ни таблицы, ни статуса');
await page.screenshot({ path: `${shotsDir}\\live-leaderboard.png` });
await page.keyboard.press('Escape');

// 5) API напрямую: GET + валидация POST (невалидный запрос не должен создавать запись).
// На GitHub Pages игра обращается к общему PHP на happymilko.site (CORS).
const apiCheck = await page.evaluate(async (apiBase) => {
  const base = apiBase || new URL('api/leaderboard.php', document.baseURI).toString();
  const out = {};
  try {
    const g = await fetch(`${base}?limit=5`, { cache: 'no-store' });
    const j = await g.json();
    out.get = { status: g.status, ok: j.ok === true, entries: Array.isArray(j.entries), total: j.total };
  } catch (e) {
    out.get = { error: String(e) };
  }
  try {
    const p = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'bad', nickname: 'x' }),
    });
    out.postInvalid = { status: p.status, body: await p.json().catch(() => null) };
  } catch (e) {
    out.postInvalid = { error: String(e) };
  }
  return out;
}, staticHost ? 'https://happymilko.site/games/wlgquest/api/leaderboard.php' : null);
if (apiCheck.get.status !== 200 || !apiCheck.get.ok || !apiCheck.get.entries) {
  problems.push(`api GET: неожиданный ответ ${JSON.stringify(apiCheck.get)}`);
}
if (apiCheck.postInvalid.status !== 422) {
  problems.push(`api POST invalid: статус ${apiCheck.postInvalid.status}, ожидалось 422`);
}

// 6) На зеркале GitHub Pages не должно публиковаться PHP-исходником.
let mirrorPhp = null;
if (staticHost) {
  const rel = new URL('api/leaderboard.php', url).toString();
  try {
    const r = await fetch(rel, { cache: 'no-store' });
    const text = await r.text();
    mirrorPhp = { status: r.status, type: r.headers.get('content-type') || '', php: text.includes('<?php') };
    if (mirrorPhp.php) problems.push(`gh-pages: ${rel} отдаётся как исходник PHP`);
  } catch (e) {
    mirrorPhp = { error: String(e) };
  }
}

const info = await page.evaluate(() => {
  const imgs = Array.from(document.querySelectorAll('img')).map((i) => ({
    src: i.getAttribute('src'),
    ok: i.complete && i.naturalWidth > 0,
  }));
  return {
    title: document.title,
    robots: document.querySelector('meta[name="robots"]')?.getAttribute('content'),
    description: document.querySelector('meta[name="description"]')?.getAttribute('content'),
    imgs,
  };
});
if (info.robots !== 'noindex, nofollow') problems.push(`meta robots: ${info.robots}`);
const broken = info.imgs.filter((i) => !i.ok);
if (broken.length) problems.push(`broken images: ${broken.map((b) => b.src).join(', ')}`);

console.log(
  JSON.stringify(
    {
      info,
      hub,
      zone,
      leaderboard: lb,
      apiCheck,
      mirrorPhp,
      api,
      requests: [...new Set(requests)],
      problems: [...new Set(problems)],
    },
    null,
    1,
  ),
);
await browser.close();
process.exitCode = problems.length ? 1 : 0;
