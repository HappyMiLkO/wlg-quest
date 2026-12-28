// Локальный визуальный редактор предметов WLG Quest.
// Запуск: npm run edit:items  (или node tools/item_editor.mjs --no-open)
//
// Поднимает Vite dev-сервер и добавляет два локальных эндпоинта:
//   GET  /__editor/layout — читает tools/artgen/layout.json
//   POST /__editor/save   — сохраняет hotspot/crop в layout.json и src/game/data.ts
// В production-сборку (dist) редактор и эндпоинты не попадают.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LAYOUT_PATH = path.join(ROOT, 'tools', 'artgen', 'layout.json');
const DATA_PATH = path.join(ROOT, 'src', 'game', 'data.ts');
const MAX_BODY = 1024 * 1024;
const FIELDS = ['hotspot', 'crop'];

const json = (res, status, payload) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
};

const readJsonBody = (req) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('Слишком большой запрос'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Некорректный JSON'));
      }
    });
    req.on('error', reject);
  });

const round1 = (v) => Math.round(v * 10) / 10;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function cleanRect(raw, label) {
  if (!Array.isArray(raw) || raw.length !== 4 || !raw.every((v) => typeof v === 'number' && Number.isFinite(v))) {
    throw new Error(`Некорректный прямоугольник: ${label}`);
  }
  let [x, y, w, h] = raw.map(round1);
  w = clamp(w, 1, 100);
  h = clamp(h, 1, 100);
  x = clamp(x, 0, round1(100 - w));
  y = clamp(y, 0, round1(100 - h));
  return [x, y, w, h];
}

function fmtNum(v) {
  const r = round1(Number(v));
  return Number.isInteger(r) ? String(r) : String(r);
}

function rectTs([x, y, w, h]) {
  return `{ x: ${fmtNum(x)}, y: ${fmtNum(y)}, w: ${fmtNum(w)}, h: ${fmtNum(h)} }`;
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Обновляет hotspot/crop (а также portals/eggs, если они пришли) в src/game/data.ts. */
function updateDataTs(layout) {
  const original = fs.readFileSync(DATA_PATH, 'utf8');
  let src = original;
  const missing = [];

  for (const [id, rects] of Object.entries(layout.items ?? {})) {
    for (const field of FIELDS) {
      if (!rects[field]) continue;
      const re = new RegExp(`(id: '${escapeRe(id)}',[\\s\\S]{0,2500}?${field}: )\\{[^}]*\\}`);
      if (!re.test(src)) {
        missing.push(`${id}.${field}`);
        continue;
      }
      src = src.replace(re, (_, pre) => pre + rectTs(rects[field]));
    }
  }

  for (const [zoneId, rect] of Object.entries(layout.portals ?? {})) {
    const re = new RegExp(`(\\n    id: '${escapeRe(zoneId)}',[\\s\\S]{0,2500}?portal: )\\{[^}]*\\}`);
    if (!re.test(src)) {
      missing.push(`portal.${zoneId}`);
      continue;
    }
    src = src.replace(re, (_, pre) => pre + rectTs(rect));
  }

  for (const [eggId, rect] of Object.entries(layout.eggs ?? {})) {
    const re = new RegExp(`(id: '${escapeRe(eggId)}',[\\s\\S]{0,200}?rect: )\\{[^}]*\\}`);
    if (!re.test(src)) {
      missing.push(`egg.${eggId}`);
      continue;
    }
    src = src.replace(re, (_, pre) => pre + rectTs(rect));
  }

  if (missing.length > 0) {
    throw new Error(`Не найдены в data.ts: ${missing.join(', ')}`);
  }
  fs.writeFileSync(DATA_PATH, src, 'utf8');
  return original;
}

function editorApiPlugin() {
  return {
    name: 'wlg-item-editor-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
        if (pathname === '/__editor/layout' && req.method === 'GET') {
          try {
            const layout = JSON.parse(fs.readFileSync(LAYOUT_PATH, 'utf8'));
            json(res, 200, { ok: true, layout });
          } catch (e) {
            json(res, 500, { ok: false, error: String(e.message || e) });
          }
          return;
        }
        if (pathname === '/__editor/save' && req.method === 'POST') {
          (async () => {
            let layoutBackup = null;
            try {
              const body = await readJsonBody(req);
              if (!body || typeof body !== 'object' || !body.items || typeof body.items !== 'object') {
                throw new Error('Нет данных items');
              }
              const layout = JSON.parse(fs.readFileSync(LAYOUT_PATH, 'utf8'));
              layoutBackup = fs.readFileSync(LAYOUT_PATH, 'utf8');
              let changed = 0;
              for (const id of Object.keys(layout.items ?? {})) {
                const incoming = body.items[id];
                if (!incoming) continue;
                for (const field of FIELDS) {
                  if (!incoming[field]) continue;
                  const next = cleanRect(incoming[field], `${id}.${field}`);
                  layout.items[id][field] = next;
                  changed += 1;
                }
              }
              for (const field of ['portals', 'eggs']) {
                if (!body[field] || typeof body[field] !== 'object' || !layout[field]) continue;
                for (const id of Object.keys(layout[field])) {
                  if (body[field][id]) {
                    layout[field][id] = cleanRect(body[field][id], `${field}.${id}`);
                    changed += 1;
                  }
                }
              }
              if (changed === 0) throw new Error('Нечего сохранять');
              fs.writeFileSync(LAYOUT_PATH, `${JSON.stringify(layout, null, 2)}\n`, 'utf8');
              try {
                updateDataTs(layout);
              } catch (e) {
                fs.writeFileSync(LAYOUT_PATH, layoutBackup, 'utf8');
                throw e;
              }
              json(res, 200, {
                ok: true,
                changed,
                updatedAt: new Date().toISOString(),
                files: ['tools/artgen/layout.json', 'src/game/data.ts'],
              });
            } catch (e) {
              json(res, 400, { ok: false, error: String(e.message || e) });
            }
          })();
          return;
        }
        next();
      });
    },
  };
}

const args = process.argv.slice(2);
const noOpen = args.includes('--no-open');
const portArg = args.find((a) => a.startsWith('--port='));
const port = Number(portArg?.slice('--port='.length)) || Number(process.env.EDITOR_PORT) || 5180;

const server = await createServer({
  root: ROOT,
  configFile: false,
  plugins: [editorApiPlugin(), react()],
  server: {
    host: '127.0.0.1',
    port,
    strictPort: false,
    open: noOpen ? false : '/editor.html',
  },
  logLevel: 'warn',
});

await server.listen();
const address = server.httpServer?.address();
const actualPort = typeof address === 'object' && address ? address.port : port;
console.log('');
console.log('  Редактор предметов WLG Quest запущен:');
console.log(`  Редактор: http://localhost:${actualPort}/editor.html`);
console.log(`  Игра:     http://localhost:${actualPort}/`);
console.log('  Сохранение пишет в tools/artgen/layout.json и src/game/data.ts.');
console.log('  Остановить: Ctrl+C');
console.log('');
