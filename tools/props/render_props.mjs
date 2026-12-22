// Рендерит SVG-пропсы из tools/props/src/*.svg в прозрачные PNG (tools/props/out/*.png) через headless Chrome.
// Запуск: node tools/props/render_props.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(here, 'src');
const outDir = path.join(here, 'out');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});

for (const file of fs.readdirSync(srcDir).filter((f) => f.endsWith('.svg'))) {
  const svg = fs.readFileSync(path.join(srcDir, file), 'utf8');
  const m = svg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
  if (!m) {
    console.error('нет viewBox:', file);
    continue;
  }
  const w = Math.ceil(Number(m[1]));
  const h = Math.ceil(Number(m[2]));
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.setContent(
    `<!doctype html><html><body style="margin:0;background:transparent">${svg}</body></html>`,
    { waitUntil: 'load' },
  );
  const out = path.join(outDir, file.replace(/\.svg$/, '.png'));
  await page.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
  await page.close();
  console.log('rendered', file, `${w}x${h}`);
}
await browser.close();
