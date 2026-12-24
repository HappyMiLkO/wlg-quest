// Скриншоты и smoke-тест интерфейса в headless Chrome (playwright-core).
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
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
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

const url = 'http://127.0.0.1:4173/';

// ---------------- Desktop ----------------
{
  const { ctx, page } = await newPage({ width: 1440, height: 900 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await waitImages(page);
  await shot(page, '01-title');

  await page.getByRole('button', { name: /Начать расследование/ }).click();
  await shot(page, '02-intro');
  await page.getByRole('button', { name: /Погнали/ }).click().catch(async () => {
    await page.getByRole('button', { name: 'Далее' }).click();
    await page.getByRole('button', { name: 'Далее' }).click();
    await page.getByRole('button', { name: /Погнали/ }).click();
  });
  await waitImages(page);
  await shot(page, '03-hub');

  // Входим в первую локацию
  await page.locator('.museum-slot').first().click();
  await waitImages(page);
  await shot(page, '04-zone-memory');
  await page.getByRole('button', { name: /Войти в воспоминание/ }).click();
  await waitImages(page);
  await shot(page, '04b-zone-aqua');

  // Клик по первому хотспоту
  await page.locator('.hotspot').first().click({ force: true });
  await waitImages(page);
  await shot(page, '05-item-card');
  await page.getByRole('button', { name: /Забрать в коллекцию/ }).click();
  await shot(page, '06-zone-after-item');

  // Подсказка
  await page.getByRole('button', { name: /Подсказка/ }).click();
  await waitImages(page);
  await shot(page, '07-hint');

  // Собираем всю локацию: по комнатам
  for (let guard = 0; guard < 40; guard++) {
    if (await page.locator('.complete-modal').count()) break;
    const hotspot = page.locator('.hotspot:not(.is-hint)').first();
    if (await hotspot.count()) {
      await hotspot.click({ force: true });
      await page.getByRole('button', { name: /Забрать в коллекцию/ }).click();
      await page.waitForTimeout(150);
      continue;
    }
    const tabs = page.locator('.room-tab');
    const n = await tabs.count();
    let moved = false;
    for (let i = 0; i < n; i++) {
      const cls = (await tabs.nth(i).getAttribute('class')) || '';
      if (!cls.includes('is-done') && !cls.includes('is-active')) {
        await tabs.nth(i).click();
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }
  await waitImages(page);
  await shot(page, '08-zone-complete');

  await page.locator('.complete-modal .btn-primary').click();
  await waitImages(page);
  await shot(page, '09-hub-one-done');

  // Пасхалка
  await page.locator('.hotspot').first().click({ force: true });
  await shot(page, '10-hub-egg');

  // Справка
  await page.getByRole('button', { name: 'Как играть' }).click();
  await shot(page, '11-help');
  await page.keyboard.press('Escape');

  // Перезагрузка: прогресс сохранён
  await page.reload({ waitUntil: 'networkidle' });
  await waitImages(page);
  await shot(page, '12-title-saved');
  await ctx.close();
}

// ---------------- Mobile ----------------
{
  const { ctx, page } = await newPage({ width: 390, height: 844 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await waitImages(page);
  await shot(page, '20-m-title');
  await page.getByRole('button', { name: /Начать расследование/ }).click();
  await shot(page, '20b-m-intro');
  await page.getByRole('button', { name: 'Пропустить' }).click();
  await waitImages(page);
  await shot(page, '21-m-hub');
  await page.locator('.museum-slot').nth(1).click();
  await waitImages(page);
  await shot(page, '22-m-zone-memory');
  await page.getByRole('button', { name: /Войти в воспоминание/ }).click();
  await waitImages(page);
  await shot(page, '22b-m-zone');
  await page.locator('.hotspot').first().click({ force: true });
  await waitImages(page);
  await shot(page, '23-m-item-card');
  await page.getByRole('button', { name: /Забрать в коллекцию/ }).click();
  await page.getByRole('button', { name: /Подсказка/ }).click();
  await shot(page, '24-m-hint');
  await ctx.close();
}

// ---------------- Landscape phone ----------------
{
  const { ctx, page } = await newPage({ width: 844, height: 390 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await waitImages(page);
  await page.getByRole('button', { name: /Начать расследование/ }).click();
  await page.getByRole('button', { name: 'Пропустить' }).click();
  await waitImages(page);
  await shot(page, '30-phone-landscape-hub');
  await page.locator('.museum-slot').first().click();
  await waitImages(page);
  await page.getByRole('button', { name: /Войти в воспоминание/ }).click();
  await waitImages(page);
  await shot(page, '31-phone-landscape-zone');
  await ctx.close();
}

await browser.close();
server.close();

if (problems.length) {
  console.log('PROBLEMS:');
  for (const p of [...new Set(problems)]) console.log(' -', p);
} else {
  console.log('no console/page errors');
}
