// Локальный визуальный редактор предметов WLG Quest.
// Запуск: npm run edit:items  (или node tools/item_editor.mjs --no-open)
//
// Поднимает Vite dev-сервер и добавляет локальные эндпоинты (только dev):
//   GET  /__editor/layout — читает tools/artgen/layout.json
//   POST /__editor/art    — загружает новую картинку предмета в public/assets/items/custom/
//   POST /__editor/save   — сохраняет hotspot/crop/art/artSrc/artBlend в layout.json и src/game/data.ts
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
const PUBLIC_DIR = path.join(ROOT, 'public');
const CUSTOM_DIR = path.join(PUBLIC_DIR, 'assets', 'items', 'custom');
const MAX_BODY = 1024 * 1024;
const MAX_ART_BODY = 8 * 1024 * 1024;
const RECT_FIELDS = ['hotspot', 'crop', 'art'];
const BLEND_MODES = ['normal', 'screen', 'multiply'];

const json = (res, status, payload) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
};

const readBody = (req, limit, parseJson) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error(`Слишком большой запрос (лимит ${Math.round(limit / 1024 / 1024)} МБ)`));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const buf = Buffer.concat(chunks);
      if (!parseJson) {
        resolve(buf);
        return;
      }
      try {
        resolve(JSON.parse(buf.toString('utf8')));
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

function cleanArtSrc(raw, label) {
  if (typeof raw !== 'string' || !/^assets\/items\/[a-z0-9._/-]+$/i.test(raw) || raw.includes('..')) {
    throw new Error(`Некорректный путь картинки: ${label}`);
  }
  if (!fs.existsSync(path.join(PUBLIC_DIR, raw))) {
    throw new Error(`Файл картинки не найден: ${raw}`);
  }
  return raw;
}

function cleanBlend(raw, label) {
  if (!BLEND_MODES.includes(raw)) throw new Error(`Некорректный режим наложения: ${label}`);
  return raw;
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

function quoteTs(s) {
  return `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

function itemBlockRe(id) {
  // data.ts может быть с LF или CRLF (Python на Windows пишет CRLF) — допускаем оба варианта.
  return new RegExp(`^      \\{\\r?\\n        id: '${escapeRe(id)}',\\r?\\n[\\s\\S]*?^      \\},`, 'm');
}

/** Обновляет поле предмета в data.ts; если его нет — вставляет после поля `after`. */
function setItemField(block, field, literal, after) {
  const eol = block.includes('\r\n') ? '\r\n' : '\n';
  const pat = new RegExp(`^        ${field}: [^\\r\\n]*,`, 'm');
  if (pat.test(block)) return block.replace(pat, () => `        ${field}: ${literal},`);
  if (after) {
    const anchor = new RegExp(`^        ${after}: [^\\r\\n]*,`, 'm');
    if (anchor.test(block)) return block.replace(anchor, (m) => `${m}${eol}        ${field}: ${literal},`);
  }
  return null;
}

/** Обновляет hotspot/crop/art/artSrc/artBlend (а также portals/eggs) в src/game/data.ts. */
function updateDataTs(layout) {
  const original = fs.readFileSync(DATA_PATH, 'utf8');
  let src = original;
  const missing = [];

  for (const [id, vals] of Object.entries(layout.items ?? {})) {
    const re = itemBlockRe(id);
    const m = re.exec(src);
    if (!m) {
      missing.push(`item.${id}`);
      continue;
    }
    let block = m[0];
    let ok = true;
    for (const field of RECT_FIELDS) {
      if (!vals[field]) continue;
      const next = setItemField(block, field, rectTs(vals[field]), field === 'art' ? 'crop' : undefined);
      if (next === null) ok = false;
      else block = next;
    }
    if (vals.artSrc != null) {
      const next = setItemField(block, 'artSrc', quoteTs(vals.artSrc), 'art');
      if (next === null) ok = false;
      else block = next;
    }
    if (vals.artBlend != null) {
      const next = setItemField(block, 'artBlend', quoteTs(vals.artBlend), 'artSrc');
      if (next === null) ok = false;
      else block = next;
    }
    if (!ok) {
      missing.push(`item.${id} (нет поля для вставки)`);
      continue;
    }
    src = src.slice(0, m.index) + block + src.slice(m.index + m[0].length);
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

/** Удаляет из public/assets/items/custom/ файлы, на которые никто не ссылается. */
function cleanupCustomArt(layout) {
  if (!fs.existsSync(CUSTOM_DIR)) return;
  const used = new Set(
    Object.values(layout.items ?? {})
      .map((it) => (typeof it.artSrc === 'string' && it.artSrc.startsWith('assets/items/custom/') ? it.artSrc : null))
      .filter(Boolean),
  );
  for (const name of fs.readdirSync(CUSTOM_DIR)) {
    const rel = `assets/items/custom/${name}`;
    if (used.has(rel)) continue;
    try {
      fs.unlinkSync(path.join(CUSTOM_DIR, name));
    } catch {
      /* ignore */
    }
  }
}

function sniffExt(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (
    buf.length > 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function editorApiPlugin() {
  return {
    name: 'wlg-item-editor-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const pathname = url.pathname;

        // Vite запоминает список файлов public/ на старте, а custom/ намеренно исключён из watcher,
        // поэтому свежезагруженные картинки отдаём сами (в production их копирует сборка).
        if (pathname.startsWith('/assets/items/custom/') && (req.method === 'GET' || req.method === 'HEAD')) {
          const name = pathname.slice('/assets/items/custom/'.length);
          if (!/^[a-z0-9._-]+$/i.test(name) || name.includes('..')) {
            res.statusCode = 400;
            res.end('Bad custom art path');
            return;
          }
          const file = path.join(CUSTOM_DIR, name);
          if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
            res.statusCode = 404;
            res.end('Custom art not found');
            return;
          }
          const ext = path.extname(name).slice(1).toLowerCase();
          const types = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
          res.statusCode = 200;
          res.setHeader('Content-Type', types[ext] ?? 'application/octet-stream');
          res.setHeader('Content-Length', fs.statSync(file).size);
          res.setHeader('Cache-Control', 'no-store');
          if (req.method === 'HEAD') res.end();
          else fs.createReadStream(file).pipe(res);
          return;
        }

        if (pathname === '/__editor/layout' && req.method === 'GET') {
          try {
            const layout = JSON.parse(fs.readFileSync(LAYOUT_PATH, 'utf8'));
            json(res, 200, { ok: true, layout });
          } catch (e) {
            json(res, 500, { ok: false, error: String(e.message || e) });
          }
          return;
        }

        if (pathname === '/__editor/art' && req.method === 'POST') {
          (async () => {
            try {
              const itemId = url.searchParams.get('item') ?? '';
              const layout = JSON.parse(fs.readFileSync(LAYOUT_PATH, 'utf8'));
              if (!layout.items || !Object.prototype.hasOwnProperty.call(layout.items, itemId)) {
                throw new Error(`Неизвестный предмет: ${itemId}`);
              }
              const body = await readBody(req, MAX_ART_BODY, false);
              if (!body.length) throw new Error('Пустой файл');
              const ext = sniffExt(body);
              if (!ext) throw new Error('Нужен файл PNG, WebP или JPG');
              fs.mkdirSync(CUSTOM_DIR, { recursive: true });
              const name = `${itemId}-${Date.now()}.${ext}`;
              fs.writeFileSync(path.join(CUSTOM_DIR, name), body);
              json(res, 200, { ok: true, url: `assets/items/custom/${name}`, bytes: body.length });
            } catch (e) {
              json(res, 400, { ok: false, error: String(e.message || e) });
            }
          })();
          return;
        }

        if (pathname === '/__editor/save' && req.method === 'POST') {
          (async () => {
            let layoutBackup = null;
            try {
              const body = await readBody(req, MAX_BODY, true);
              if (!body || typeof body !== 'object' || !body.items || typeof body.items !== 'object') {
                throw new Error('Нет данных items');
              }
              const layout = JSON.parse(fs.readFileSync(LAYOUT_PATH, 'utf8'));
              layoutBackup = fs.readFileSync(LAYOUT_PATH, 'utf8');
              let changed = 0;
              for (const id of Object.keys(layout.items ?? {})) {
                const incoming = body.items[id];
                if (!incoming) continue;
                for (const field of RECT_FIELDS) {
                  if (!incoming[field]) continue;
                  layout.items[id][field] = cleanRect(incoming[field], `${id}.${field}`);
                  changed += 1;
                }
                if (incoming.artSrc != null) {
                  layout.items[id].artSrc = cleanArtSrc(incoming.artSrc, `${id}.artSrc`);
                  changed += 1;
                }
                if (incoming.artBlend != null) {
                  layout.items[id].artBlend = cleanBlend(incoming.artBlend, `${id}.artBlend`);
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
              cleanupCustomArt(layout);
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
    // Загрузка картинки в custom/ не должна перезагружать страницу редактора.
    watch: { ignored: ['**/public/assets/items/custom/**'] },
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
