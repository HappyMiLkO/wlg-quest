// Быстрый smoke-тест опубликованной игры: node tools/live_check.mjs [url]
import { chromium } from 'playwright-core';

const url = process.argv[2] || 'https://happymilko.site/games/wlgquest/';
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ru-RU' });
const page = await ctx.newPage();
const problems = [];
const requests = [];
page.on('console', (m) => {
  if (m.type() === 'error') problems.push(`console: ${m.text()}`);
});
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('response', (r) => {
  if (r.status() >= 400) problems.push(`http ${r.status()}: ${r.url()}`);
  if (/\.(mp3|ogg|m4a)(\?|$)/.test(r.url())) requests.push(`${r.status()} ${r.url().split('/').pop()}`);
});

await page.goto(url, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Начать расследование/ }).click();
await page.getByRole('button', { name: 'Пропустить' }).click();
await page.waitForTimeout(1500);
await page.locator('.museum-slot').first().click();
await page.waitForTimeout(800);
await page.getByRole('button', { name: /Войти в воспоминание/ }).click();
await page.waitForTimeout(1500);
await page.getByRole('button', { name: /Подсказка/ }).click();
await page.waitForTimeout(600);

const info = await page.evaluate(() => {
  const imgs = Array.from(document.querySelectorAll('img')).map((i) => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 }));
  const hot = document.querySelectorAll('.hotspot').length;
  return { title: document.title, imgs, hot, robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') };
});
await page.screenshot({ path: 'C:\\Users\\gunno\\AppData\\Local\\Temp\\opencode\\wlg_shots\\live-zone.png' });
console.log(JSON.stringify({ info, requests: [...new Set(requests)], problems: [...new Set(problems)] }, null, 1));
await browser.close();
