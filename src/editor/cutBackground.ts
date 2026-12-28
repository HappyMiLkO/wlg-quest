// Автоматическое удаление фона у загружаемых картинок предметов.
//
// Картинки часто приходят без альфа-канала: JPG/PNG с однотонным фоном (белым,
// цветным) или с «шахматкой», нарисованной вместо прозрачности (так выглядят
// картинки «без фона», сохранённые как JPG). Модуль находит фон по цветам рамки
// картинки, вырезает связанные с краем области и замкнутые «дырки» фона,
// подчищает шум и ореолы по краю, обрезает прозрачные поля и отдаёт PNG с альфой.
// Если фон сложный (фото/градиент) — возвращает null, картинка остаётся как есть.

export type CutReason = 'alpha' | 'solid' | 'checker' | 'none' | 'disabled';

export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface CutBackgroundResult {
  image: RgbaImage;
  reason: 'solid' | 'checker';
}

export interface PreparedArt {
  blob: Blob;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  reason: CutReason;
  note: string;
}

const MAX_SIDE = 1600;
const MAX_ART_BYTES = 8 * 1024 * 1024;
const TOL = 32;

interface BorderCluster {
  sr: number;
  sg: number;
  sb: number;
  n: number;
  r: number;
  g: number;
  b: number;
  share: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function borderClusters(data: Uint8ClampedArray, w: number, h: number): { clusters: BorderCluster[]; coverage: number } {
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  const add = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    const qr = data[i] >> 3;
    const qg = data[i + 1] >> 3;
    const qb = data[i + 2] >> 3;
    const key = (qr << 10) | (qg << 5) | qb;
    let e = buckets.get(key);
    if (!e) {
      e = { count: 0, r: qr * 8 + 4, g: qg * 8 + 4, b: qb * 8 + 4 };
      buckets.set(key, e);
    }
    e.count++;
  };
  const ring = 2;
  for (let x = 0; x < w; x++) {
    for (let k = 0; k < ring; k++) {
      add(x, k);
      add(x, h - 1 - k);
    }
  }
  for (let y = 0; y < h; y++) {
    for (let k = 0; k < ring; k++) {
      add(k, y);
      add(w - 1 - k, y);
    }
  }

  const sorted = [...buckets.values()].sort((a, b) => b.count - a.count);
  const clusters: BorderCluster[] = [];
  let total = 0;
  for (const bk of sorted) {
    total += bk.count;
    let placed = false;
    for (const c of clusters) {
      const dr = bk.r - c.r;
      const dg = bk.g - c.g;
      const db = bk.b - c.b;
      if (dr * dr + dg * dg + db * db <= 32 * 32) {
        c.sr += bk.r * bk.count;
        c.sg += bk.g * bk.count;
        c.sb += bk.b * bk.count;
        c.n += bk.count;
        c.r = c.sr / c.n;
        c.g = c.sg / c.n;
        c.b = c.sb / c.n;
        placed = true;
        break;
      }
    }
    if (!placed) {
      clusters.push({
        sr: bk.r * bk.count,
        sg: bk.g * bk.count,
        sb: bk.b * bk.count,
        n: bk.count,
        r: bk.r,
        g: bk.g,
        b: bk.b,
        share: 0,
      });
    }
  }
  if (total === 0) return { clusters: [], coverage: 0 };
  const kept = clusters
    .map((c) => ({ ...c, share: c.n / total }))
    .filter((c) => c.share >= 0.08)
    .sort((a, b) => b.share - a.share)
    .slice(0, 3);
  const coverage = kept.reduce((sum, c) => sum + c.share, 0);

  const merged: BorderCluster[] = [];
  for (const c of kept) {
    let combined = false;
    for (const m of merged) {
      const dr = c.r - m.r;
      const dg = c.g - m.g;
      const db = c.b - m.b;
      if (dr * dr + dg * dg + db * db <= 28 * 28) {
        m.sr += c.sr;
        m.sg += c.sg;
        m.sb += c.sb;
        m.n += c.n;
        m.r = m.sr / m.n;
        m.g = m.sg / m.n;
        m.b = m.sb / m.n;
        m.share = m.n / total;
        combined = true;
        break;
      }
    }
    if (!combined) merged.push({ ...c });
  }
  merged.sort((a, b) => b.n - a.n);
  return { clusters: merged, coverage };
}

/**
 * Вырезает однотонный/шахматный фон из непрозрачной картинки.
 * Возвращает новый обрезанный RGBA-массив или null, если фон не распознан.
 */
export function removeUniformBackground(image: RgbaImage): CutBackgroundResult | null {
  const { width: w, height: h, data } = image;
  const total = w * h;
  if (w < 3 || h < 3 || total === 0) return null;

  const { clusters, coverage } = borderClusters(data, w, h);
  if (coverage < 0.55 || clusters.length === 0) return null;
  if (clusters.length >= 2) {
    // Несколько цветов рамки считаем фоном только если это нейтральная «шахматка»
    // или простой двухцветный фон, а не пёстрое фото.
    const neutral = clusters.every((c) => Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) <= 26);
    if (!neutral || coverage < 0.78 || clusters[0].share < 0.25) return null;
  }
  const reason: 'solid' | 'checker' = clusters.length >= 2 ? 'checker' : 'solid';
  const pal = new Float32Array(clusters.length * 3);
  clusters.forEach((c, k) => {
    pal[k * 3] = c.r;
    pal[k * 3 + 1] = c.g;
    pal[k * 3 + 2] = c.b;
  });
  const kCount = clusters.length;

  const dsq = new Float32Array(total);
  const near = new Uint8Array(total);
  for (let p = 0, i = 0; p < total; p++, i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    let best = Infinity;
    let bi = 0;
    for (let k = 0; k < kCount; k++) {
      const dr = r - pal[k * 3];
      const dg = g - pal[k * 3 + 1];
      const db = b - pal[k * 3 + 2];
      const d = dr * dr + dg * dg + db * db;
      if (d < best) {
        best = d;
        bi = k;
      }
    }
    dsq[p] = best;
    near[p] = bi;
  }

  const tolSq = TOL * TOL;
  const bg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qh = 0;
  let qt = 0;
  const seed = (p: number) => {
    if (!bg[p] && dsq[p] <= tolSq) {
      bg[p] = 1;
      queue[qt++] = p;
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x);
    seed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    seed(y * w);
    seed(y * w + w - 1);
  }
  while (qh < qt) {
    const p = queue[qh++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) seed(p - 1);
    if (x < w - 1) seed(p + 1);
    if (y > 0) seed(p - w);
    if (y < h - 1) seed(p + w);
  }

  // Замкнутые области фона внутри предмета (например, просветы между ремешками):
  // убираем связные компоненты, очень похожие на цвет фона.
  const tol2Sq = (TOL * 0.85) * (TOL * 0.85);
  const coreSq = (TOL * 0.55) * (TOL * 0.55);
  const seen = bg.slice();
  const comp = new Int32Array(total);
  for (let start = 0; start < total; start++) {
    if (seen[start] || dsq[start] > tol2Sq) continue;
    comp[0] = start;
    seen[start] = 1;
    let head = 0;
    let tail = 1;
    while (head < tail) {
      const p = comp[head++];
      const x = p % w;
      const y = (p - x) / w;
      const visit = (q: number) => {
        if (!seen[q] && dsq[q] <= tol2Sq) {
          seen[q] = 1;
          comp[tail++] = q;
        }
      };
      if (x > 0) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (y > 0) visit(p - w);
      if (y < h - 1) visit(p + w);
    }
    if (tail >= 6) {
      let core = 0;
      for (let k = 0; k < tail; k++) {
        if (dsq[comp[k]] <= coreSq) core++;
      }
      if (core / tail >= 0.65) {
        for (let k = 0; k < tail; k++) bg[comp[k]] = 1;
      }
    }
  }

  const fg = new Uint8Array(total);
  let bgCount = 0;
  for (let p = 0; p < total; p++) {
    if (bg[p]) bgCount++;
    else fg[p] = 1;
  }
  const bgFrac = bgCount / total;
  if (bgFrac < 0.015 || bgFrac > 0.995) return null;

  // Мелкие островки «шума» на фоне (артефакты JPEG, переходы шахматки) — в фон.
  seen.fill(0);
  const minArea = Math.min(600, Math.max(12, Math.floor(total * 0.0004)));
  for (let start = 0; start < total; start++) {
    if (!fg[start] || seen[start]) continue;
    comp[0] = start;
    seen[start] = 1;
    let head = 0;
    let tail = 1;
    while (head < tail) {
      const p = comp[head++];
      const x = p % w;
      const y = (p - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const q = ny * w + nx;
          if (fg[q] && !seen[q]) {
            seen[q] = 1;
            comp[tail++] = q;
          }
        }
      }
    }
    if (tail < minArea) {
      for (let k = 0; k < tail; k++) fg[comp[k]] = 0;
    }
  }

  // Матируем кайму: для граничных пикселей оцениваем долю предмета по проекции
  // цвета на отрезок «цвет фона → цвет ядра предмета» и убираем светлый ореол.
  const out = new Uint8ClampedArray(data);
  const alpha = new Uint8Array(total);
  for (let p = 0; p < total; p++) alpha[p] = fg[p] ? 255 : 0;
  const dLimitSq = (TOL * 2) * (TOL * 2);
  for (let p = 0; p < total; p++) {
    if (!fg[p]) continue;
    const x = p % w;
    const y = (p - x) / w;
    let boundary = false;
    for (let dy = -1; dy <= 1 && !boundary; dy++) {
      const ny = y + dy;
      if (ny < 0 || ny >= h) continue;
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        if (nx < 0 || nx >= w) continue;
        if (!fg[ny * w + nx]) {
          boundary = true;
          break;
        }
      }
    }
    if (!boundary) continue;

    // Ядро предмета рядом — самый далёкий от палитры пиксель в окне 5×5.
    let bestDsq = -1;
    let bestP = p;
    const y0 = Math.max(0, y - 2);
    const y1 = Math.min(h - 1, y + 2);
    const x0 = Math.max(0, x - 2);
    const x1 = Math.min(w - 1, x + 2);
    for (let yy = y0; yy <= y1; yy++) {
      for (let xx = x0; xx <= x1; xx++) {
        const q = yy * w + xx;
        if (fg[q] && dsq[q] > bestDsq) {
          bestDsq = dsq[q];
          bestP = q;
        }
      }
    }
    const fi = bestP * 4;
    const fr = data[fi];
    const fgC = data[fi + 1];
    const fb = data[fi + 2];
    const bi = near[p];
    const br = pal[bi * 3];
    const bgC = pal[bi * 3 + 1];
    const bb = pal[bi * 3 + 2];
    const fbr = fr - br;
    const fbg = fgC - bgC;
    const fbb = fb - bb;
    const denom = fbr * fbr + fbg * fbg + fbb * fbb;
    if (denom < 1600) continue;
    const ci = p * 4;
    const cr = data[ci];
    const cg = data[ci + 1];
    const cb = data[ci + 2];
    const a = clamp(((cr - br) * fbr + (cg - bgC) * fbg + (cb - bb) * fbb) / denom, 0, 1);
    if (dsq[p] > dLimitSq && a > 0.75) continue;
    if (a < 0.1) {
      alpha[p] = 0;
      fg[p] = 0;
      continue;
    }
    alpha[p] = Math.round(a * 255);
    if (a >= 0.35) {
      const inv = 1 / a;
      out[ci] = clamp((cr - (1 - a) * br) * inv, fr - 25, fr + 25);
      out[ci + 1] = clamp((cg - (1 - a) * bgC) * inv, fgC - 25, fgC + 25);
      out[ci + 2] = clamp((cb - (1 - a) * bb) * inv, fb - 25, fb + 25);
    } else {
      out[ci] = fr;
      out[ci + 1] = fgC;
      out[ci + 2] = fb;
    }
  }

  // Обрезаем прозрачные поля.
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let p = 0; p < total; p++) {
    if (alpha[p] < 8) {
      alpha[p] = 0;
      continue;
    }
    const x = p % w;
    const y = (p - x) / w;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (maxX < minX || maxY < minY) return null;
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const cropped = new Uint8ClampedArray(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    const src = ((minY + y) * w + minX) * 4;
    const dst = y * cw * 4;
    cropped.set(out.subarray(src, src + cw * 4), dst);
    for (let x = 0; x < cw; x++) {
      const a = alpha[(minY + y) * w + minX + x];
      cropped[dst + x * 4 + 3] = a;
    }
  }
  return { image: { width: cw, height: ch, data: cropped }, reason };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Не удалось сохранить картинку'));
      },
      type,
      quality,
    );
  });
}

/**
 * Готовит выбранный в редакторе файл к загрузке:
 * - PNG/WebP с настоящей прозрачностью оставляет как есть;
 * - непрозрачную картинку с однотонным/шахматным фоном вырезает в PNG с альфой;
 * - если фон сложный — загружает оригинал.
 */
export async function prepareArtFile(file: File, cutBackground: boolean): Promise<PreparedArt> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error('не удалось прочитать картинку');
  }
  const originalWidth = bmp.width;
  const originalHeight = bmp.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(originalWidth, originalHeight));
  const w = Math.max(1, Math.round(originalWidth * scale));
  const h = Math.max(1, Math.round(originalHeight * scale));

  try {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('не удалось подготовить canvas');
    ctx.drawImage(bmp, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);

    // Настоящая прозрачность уже есть — не трогаем файл.
    let transparent = 0;
    for (let i = 3; i < imageData.data.length; i += 4) {
      if (imageData.data[i] < 250) transparent++;
    }
    if (transparent / (w * h) > 0.005) {
      return {
        blob: file,
        width: originalWidth,
        height: originalHeight,
        originalWidth,
        originalHeight,
        reason: 'alpha',
        note: 'прозрачность сохранена',
      };
    }
    if (!cutBackground) {
      return {
        blob: file,
        width: originalWidth,
        height: originalHeight,
        originalWidth,
        originalHeight,
        reason: 'disabled',
        note: 'фон не убирался',
      };
    }

    const cut = removeUniformBackground(imageData);
    if (!cut) {
      return {
        blob: file,
        width: originalWidth,
        height: originalHeight,
        originalWidth,
        originalHeight,
        reason: 'none',
        note: 'фон не распознан — загружено как есть',
      };
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = cut.image.width;
    outCanvas.height = cut.image.height;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) throw new Error('не удалось подготовить canvas');
    const outImage = new ImageData(cut.image.width, cut.image.height);
    outImage.data.set(cut.image.data);
    outCtx.putImageData(outImage, 0, 0);
    let blob = await canvasToBlob(outCanvas, 'image/png');
    if (blob.size > MAX_ART_BYTES) {
      blob = await canvasToBlob(outCanvas, 'image/webp', 0.92);
    }
    if (blob.size > MAX_ART_BYTES) throw new Error('картинка слишком большая даже после сжатия');
    return {
      blob,
      width: cut.image.width,
      height: cut.image.height,
      originalWidth,
      originalHeight,
      reason: cut.reason,
      note:
        cut.reason === 'checker'
          ? 'фон-шахматка убран, рисунок обрезан по краю'
          : 'однотонный фон убран, рисунок обрезан по краю',
    };
  } finally {
    bmp.close();
  }
}
