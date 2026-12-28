import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { SceneCrop, type SceneLayer } from '../components/Scene';
import { ZONES } from '../game/data';
import type { ArtBlend, Rect } from '../game/types';
import { prepareArtFile } from './cutBackground';

type RectTuple = [number, number, number, number];
type Field = 'art' | 'hotspot' | 'crop';
type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
type DragHandle = Handle | 'move';

interface LayoutItem {
  scene: string;
  hotspot: RectTuple;
  crop: RectTuple;
  art: RectTuple;
  artSrc: string;
  artBlend: ArtBlend;
}

interface LayoutDefaults {
  art: RectTuple;
  artBlend: ArtBlend;
}

interface LayoutData {
  items: Record<string, LayoutItem>;
  itemDefaults?: Record<string, LayoutDefaults>;
  [key: string]: unknown;
}

interface DragState {
  id: string;
  field: Field;
  handle: DragHandle;
  startX: number;
  startY: number;
  rect: RectTuple;
}

interface RoomInfo {
  key: string;
  scene: string;
  zoneId: string;
  zoneTitle: string;
  zoneShort: string;
  zoneNumber: number;
  accent: string;
  screenId: string;
  screenTitle: string;
  hint: string;
  image: string;
  items: { id: string; name: string }[];
}

interface EditorMessage {
  kind: 'ok' | 'err' | 'info';
  text: string;
}

const MIN_SIZE = 1;
const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const SAVE_FLASH_KEY = 'wlg-editor-save-flash';
const MAX_ART_BYTES = 8 * 1024 * 1024;
const BLEND_LABELS: Record<ArtBlend, string> = {
  normal: 'обычное',
  screen: 'экран (screen)',
  multiply: 'умножение (multiply)',
};

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
const round1 = (v: number): number => Math.round(v * 10) / 10;
const snap = (v: number, free: boolean): number => (free ? round1(v) : Math.round(v * 2) / 2);

function normalizeRect(r: RectTuple): RectTuple {
  let [x, y, w, h] = r;
  w = clamp(round1(w), MIN_SIZE, 100);
  h = clamp(round1(h), MIN_SIZE, 100);
  x = clamp(round1(x), 0, round1(100 - w));
  y = clamp(round1(y), 0, round1(100 - h));
  return [x, y, w, h];
}

function fmtRect(r: RectTuple): string {
  return `${r[0]}, ${r[1]}, ${r[2]} × ${r[3]}`;
}

function toRect(r: RectTuple): Rect {
  return { x: r[0], y: r[1], w: r[2], h: r[3] };
}

function artUrl(src: string): string {
  if (/^(https?:|blob:|data:)/.test(src)) return src;
  return `/${src.replace(/^\/+/, '')}`;
}

function defaultArtSrc(id: string): string {
  return `assets/items/${id}.webp`;
}

/**
 * Вписывает новую картинку в текущую рамку art с сохранением её пропорций (сцена 16:9):
 * центр рамки сохраняется, площадь остаётся прежней (чтобы повторные замены
 * картинок с разными пропорциями не сжимали предмет раз за разом).
 */
function fitAspectInRect(rect: RectTuple, imageW: number, imageH: number): RectTuple {
  const [x, y, w, h] = rect;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const imgAspect = Math.max(0.01, imageW / imageH);
  // (nw * 16) / (nh * 9) = imgAspect  =>  nw / nh = imgAspect * 9 / 16
  const k = (imgAspect * 9) / 16;
  let nw = Math.sqrt(w * h * k);
  let nh = Math.sqrt((w * h) / k);
  const down = Math.min(1, 100 / nw, 100 / nh);
  nw = Math.max(1, nw * down);
  nh = Math.max(1, nh * down);
  const nx = clamp(cx - nw / 2, 0, 100 - nw);
  const ny = clamp(cy - nh / 2, 0, 100 - nh);
  return normalizeRect([nx, ny, nw, nh]);
}

function buildRooms(): RoomInfo[] {
  const rooms: RoomInfo[] = [];
  for (const zone of ZONES) {
    for (const screen of zone.screens) {
      rooms.push({
        key: `${zone.id}/${screen.id}`,
        scene: `zones/${zone.id}/${screen.id}`,
        zoneId: zone.id,
        zoneTitle: zone.title,
        zoneShort: zone.shortTitle,
        zoneNumber: zone.number,
        accent: zone.accent,
        screenId: screen.id,
        screenTitle: screen.title,
        hint: screen.hint,
        image: `/${screen.image}`,
        items: zone.items.filter((item) => item.screen === screen.id).map((item) => ({ id: item.id, name: item.name })),
      });
    }
  }
  return rooms;
}

const ROOMS = buildRooms();

function coordsMarkdown(layout: LayoutData): string {
  const lines: string[] = [
    '| Локация | Комната | Предмет | id | art x, y, w, h | hotspot x, y, w, h | crop x, y, w, h |',
    '|---|---|---|---|---|---|---|',
  ];
  for (const room of ROOMS) {
    for (const item of room.items) {
      const li = layout.items[item.id];
      if (!li) continue;
      lines.push(
        `| ${room.zoneShort} | ${room.screenTitle} | ${item.name} | \`${item.id}\` | ${fmtRect(li.art)} | ${fmtRect(li.hotspot)} | ${fmtRect(li.crop)} |`,
      );
    }
  }
  return lines.join('\n');
}

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

function NumberField({ label, value, min, max, onChange }: NumberFieldProps) {
  // Пока поле в фокусе, показываем черновик: иначе промежуточные «4», «48», «48.» не дают ввести 48.5.
  const [draft, setDraft] = useState<string>(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  const commit = () => {
    const raw = draft.trim().replace(',', '.');
    const v = raw === '' ? Number.NaN : Number(raw);
    if (Number.isFinite(v)) onChange(clamp(v, min, max));
    else setDraft(String(value));
  };

  return (
    <label className="ed-num">
      <span>{label}</span>
      <input
        type="number"
        step={0.5}
        min={min}
        max={max}
        value={focused ? draft : String(value)}
        onFocus={(e) => {
          setFocused(true);
          setDraft(String(value));
          e.currentTarget.select();
        }}
        onChange={(e) => {
          setFocused(true);
          setDraft(e.target.value);
        }}
        onBlur={() => {
          commit();
          setFocused(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            setDraft(String(value));
            setFocused(false);
            e.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

export function ItemEditor() {
  const [layout, setLayout] = useState<LayoutData | null>(null);
  const [savedItems, setSavedItems] = useState<string>('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [roomKey, setRoomKey] = useState<string>(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('room');
      if (q && ROOMS.some((r) => r.key === q)) return q;
    } catch {
      /* ignore */
    }
    return ROOMS[0].key;
  });
  const [tool, setTool] = useState<Field>('art');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showRects, setShowRects] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cutBackground, setCutBackground] = useState(true);
  const [message, setMessage] = useState<EditorMessage | null>(() => {
    try {
      const text = sessionStorage.getItem(SAVE_FLASH_KEY);
      if (text) {
        sessionStorage.removeItem(SAVE_FLASH_KEY);
        return { kind: 'ok', text };
      }
    } catch {
      /* ignore */
    }
    return null;
  });
  const [dragging, setDragging] = useState<{ id: string; field: Field; handle: DragHandle } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/__editor/layout', { cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return (await r.json()) as { layout?: LayoutData };
      })
      .then((data) => {
        if (!alive) return;
        if (!data.layout || typeof data.layout.items !== 'object') throw new Error('Некорректный ответ сервера');
        for (const [id, item] of Object.entries(data.layout.items)) {
          if (!Array.isArray(item.art) || !item.artSrc || !item.artBlend) {
            throw new Error(`В layout.json у предмета ${id} нет art/artSrc/artBlend — запусти python tools/artgen/build_item_layers.py`);
          }
        }
        setLayout(data.layout);
        setSavedItems(JSON.stringify(data.layout.items));
      })
      .catch((e: unknown) => {
        if (alive) setLoadError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      alive = false;
    };
  }, []);

  const room = useMemo(() => ROOMS.find((r) => r.key === roomKey) ?? ROOMS[0], [roomKey]);

  useEffect(() => {
    if (!layout) return;
    const first = room.items[0]?.id ?? null;
    setSelectedId((prev) => (prev && room.items.some((i) => i.id === prev) ? prev : first));
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', room.key);
      window.history.replaceState(null, '', url);
    } catch {
      /* ignore */
    }
  }, [room, layout]);

  const dirty = Boolean(layout && JSON.stringify(layout.items) !== savedItems);
  const dirtyCount = useMemo(() => {
    if (!layout || !savedItems) return 0;
    try {
      const base = JSON.parse(savedItems) as Record<string, LayoutItem>;
      return Object.keys(layout.items).filter((id) => JSON.stringify(layout.items[id]) !== JSON.stringify(base[id]))
        .length;
    } catch {
      return 0;
    }
  }, [layout, savedItems]);

  const updateRect = useCallback((id: string, field: Field, rect: RectTuple) => {
    setLayout((prev) => {
      if (!prev || !prev.items[id]) return prev;
      const clean = normalizeRect(rect);
      return {
        ...prev,
        items: { ...prev.items, [id]: { ...prev.items[id], [field]: clean } },
      };
    });
  }, []);

  const updateItem = useCallback((id: string, patch: Partial<LayoutItem>) => {
    setLayout((prev) => {
      if (!prev || !prev.items[id]) return prev;
      return {
        ...prev,
        items: { ...prev.items, [id]: { ...prev.items[id], ...patch } },
      };
    });
  }, []);

  const pctFromEvent = useCallback((clientX: number, clientY: number): { x: number; y: number } => {
    const el = stageRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * 100,
      y: ((clientY - r.top) / r.height) * 100,
    };
  }, []);

  const startDrag = useCallback(
    (e: ReactPointerEvent, id: string, field: Field, handle: DragHandle) => {
      if (e.button !== 0 || !layout?.items[id]) return;
      e.preventDefault();
      e.stopPropagation();
      const p = pctFromEvent(e.clientX, e.clientY);
      dragRef.current = {
        id,
        field,
        handle,
        startX: p.x,
        startY: p.y,
        rect: [...layout.items[id][field]] as RectTuple,
      };
      setSelectedId(id);
      setDragging({ id, field, handle });
      try {
        stageRef.current?.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    },
    [layout, pctFromEvent],
  );

  const finishDrag = useCallback((e: ReactPointerEvent) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragging(null);
    try {
      stageRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }, []);

  const onStagePointerMove = useCallback(
    (e: ReactPointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const p = pctFromEvent(e.clientX, e.clientY);
      const dx = p.x - d.startX;
      const dy = p.y - d.startY;
      const [rx, ry, rw, rh] = d.rect;
      if (d.handle === 'move') {
        const nx = clamp(snap(rx + dx, e.altKey), 0, 100 - rw);
        const ny = clamp(snap(ry + dy, e.altKey), 0, 100 - rh);
        updateRect(d.id, d.field, [nx, ny, rw, rh]);
        return;
      }
      let left = rx;
      let top = ry;
      let right = rx + rw;
      let bottom = ry + rh;
      if (d.handle.includes('w')) left = clamp(snap(left + dx, e.altKey), 0, right - MIN_SIZE);
      if (d.handle.includes('e')) right = clamp(snap(right + dx, e.altKey), left + MIN_SIZE, 100);
      if (d.handle.includes('n')) top = clamp(snap(top + dy, e.altKey), 0, bottom - MIN_SIZE);
      if (d.handle.includes('s')) bottom = clamp(snap(bottom + dy, e.altKey), top + MIN_SIZE, 100);
      updateRect(d.id, d.field, [left, top, right - left, bottom - top]);
    },
    [pctFromEvent, updateRect],
  );

  const save = useCallback(async () => {
    if (!layout || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      sessionStorage.setItem(SAVE_FLASH_KEY, 'Сохранено: layout.json и data.ts обновлены, игра обновлена.');
    } catch {
      /* ignore */
    }
    try {
      const res = await fetch('/__editor/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: layout.items }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; updatedAt?: string } | null;
      if (!res.ok || !data?.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      const saved = JSON.stringify(layout.items);
      setSavedItems(saved);
      setMessage({ kind: 'ok', text: 'Сохранено: layout.json и data.ts обновлены, игра обновлена.' });
    } catch (e) {
      try {
        sessionStorage.removeItem(SAVE_FLASH_KEY);
      } catch {
        /* ignore */
      }
      setMessage({ kind: 'err', text: `Не сохранилось: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setSaving(false);
    }
  }, [layout, saving]);

  const revertAll = useCallback(() => {
    if (!layout || !savedItems) return;
    try {
      const base = JSON.parse(savedItems) as Record<string, LayoutItem>;
      setLayout({ ...layout, items: base });
      setMessage({ kind: 'info', text: 'Несохранённые правки отменены.' });
    } catch {
      /* ignore */
    }
  }, [layout, savedItems]);

  const revertOne = useCallback(() => {
    if (!layout || !selectedId || !savedItems) return;
    try {
      const base = JSON.parse(savedItems) as Record<string, LayoutItem>;
      const orig = base[selectedId];
      if (!orig) return;
      setLayout((prev) => (prev ? { ...prev, items: { ...prev.items, [selectedId]: orig } } : prev));
    } catch {
      /* ignore */
    }
  }, [layout, savedItems, selectedId]);

  const resetArt = useCallback(() => {
    if (!layout || !selectedId) return;
    const def = layout.itemDefaults?.[selectedId];
    updateItem(selectedId, {
      artSrc: defaultArtSrc(selectedId),
      artBlend: def?.artBlend ?? 'normal',
      ...(def ? { art: [...def.art] as RectTuple } : {}),
    });
    setMessage({ kind: 'info', text: 'Возвращён исходный рисунок и его исходное положение.' });
  }, [layout, selectedId, updateItem]);

  const fitHotspotToArt = useCallback(() => {
    if (!layout || !selectedId) return;
    const art = layout.items[selectedId].art;
    updateRect(selectedId, 'hotspot', [...art] as RectTuple);
  }, [layout, selectedId, updateRect]);

  const fitCropToArt = useCallback(() => {
    if (!layout || !selectedId) return;
    const [x, y, w, h] = layout.items[selectedId].art;
    const m = 4;
    updateRect(selectedId, 'crop', [x - m, y - m, w + m * 2, h + m * 2]);
  }, [layout, selectedId, updateRect]);

  const replaceArt = useCallback(
    async (id: string, file: File) => {
      if (!layout) return;
      if (file.size > MAX_ART_BYTES) {
        setMessage({ kind: 'err', text: `Файл слишком большой (${Math.round(file.size / 1024 / 1024)} МБ, лимит 8 МБ).` });
        return;
      }
      const typeOk = /^image\/(png|webp|jpeg)$/i.test(file.type) || /\.(png|webp|jpe?g)$/i.test(file.name);
      if (!typeOk) {
        setMessage({ kind: 'err', text: 'Нужна картинка PNG, WebP или JPG.' });
        return;
      }
      setUploading(true);
      setMessage(null);
      try {
        const prepared = await prepareArtFile(file, cutBackground);
        const res = await fetch(`/__editor/art?item=${encodeURIComponent(id)}`, {
          method: 'POST',
          headers: { 'Content-Type': prepared.blob.type || 'application/octet-stream' },
          body: prepared.blob,
        });
        const data = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; error?: string } | null;
        if (!res.ok || !data?.ok || !data.url) throw new Error(data?.error || `HTTP ${res.status}`);
        const cur = layout.items[id];
        const nextArt = fitAspectInRect(cur.art, prepared.width, prepared.height);
        updateItem(id, { artSrc: data.url, art: nextArt, artBlend: 'normal' });
        setMessage({
          kind: 'info',
          text: `Рисунок заменён (${prepared.width}×${prepared.height}, ${prepared.note}) — поправь рамку «Предмет», при желании зону клика и кадр, затем «Сохранить».`,
        });
      } catch (e) {
        setMessage({ kind: 'err', text: `Не удалось заменить рисунок: ${e instanceof Error ? e.message : String(e)}` });
      } finally {
        setUploading(false);
      }
    },
    [cutBackground, layout, updateItem],
  );

  const copyTable = useCallback(async () => {
    if (!layout) return;
    const text = coordsMarkdown(layout);
    try {
      await navigator.clipboard.writeText(text);
      setMessage({ kind: 'ok', text: 'Таблица координат скопирована в буфер обмена.' });
    } catch {
      setMessage({ kind: 'err', text: 'Не удалось скопировать таблицу — буфер обмена недоступен.' });
    }
  }, [layout]);

  // Стрелки сдвигают выбранную рамку; Shift — шаг 2%, Alt — шаг 0.5% без привязки.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          void save();
        }
        return;
      }
      if (!selectedId || !layout) return;
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const dirs: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      const dir = dirs[e.key];
      if (!dir) return;
      e.preventDefault();
      const step = e.shiftKey ? 2 : 0.5;
      const item = layout.items[selectedId];
      if (!item) return;
      const [x, y, w, h] = item[tool];
      updateRect(selectedId, tool, [
        clamp(round1(x + dir[0] * step), 0, 100 - w),
        clamp(round1(y + dir[1] * step), 0, 100 - h),
        w,
        h,
      ]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [layout, save, selectedId, tool, updateRect]);

  if (loadError) {
    return (
      <div className="ed-fatal">
        <h1>Редактор не запущен</h1>
        <p>
          Открой редактор командой <code>npm run edit:items</code> — обычный <code>npm run dev</code> не даёт сохранять
          файлы. Ошибка: {loadError}
        </p>
      </div>
    );
  }

  if (!layout) {
    return (
      <div className="ed-fatal">
        <p>Загружаем layout.json…</p>
      </div>
    );
  }

  const roomItems = room.items
    .map((item) => ({ ...item, layout: layout.items[item.id] }))
    .filter((item): item is { id: string; name: string; layout: LayoutItem } => Boolean(item.layout));
  const selectedItem = selectedId ? layout.items[selectedId] : null;
  const selectedMeta = selectedId ? roomItems.find((i) => i.id === selectedId) ?? null : null;
  const selectedIndex = selectedId ? room.items.findIndex((i) => i.id === selectedId) : -1;
  const roomLayers: SceneLayer[] = roomItems.map((item) => ({
    key: item.id,
    src: artUrl(item.layout.artSrc),
    rect: toRect(item.layout.art),
    blend: item.layout.artBlend,
  }));

  const renderRect = (
    id: string,
    name: string,
    field: Field,
    value: RectTuple,
    interactive: boolean,
    selected: boolean,
    index: number,
  ) => {
    const activeForTool = field === tool;
    const canDrag = interactive && activeForTool;
    const classNames = [
      'ed-rect',
      `ed-rect--${field}`,
      canDrag ? 'is-interactive' : 'is-passive',
      selected ? 'is-selected' : '',
      selected && activeForTool ? 'is-tool' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const style: React.CSSProperties = {
      left: `${value[0]}%`,
      top: `${value[1]}%`,
      width: `${value[2]}%`,
      height: `${value[3]}%`,
      zIndex: selected ? 30 : 10 + index,
    };
    return (
      <div
        key={`${field}:${id}`}
        className={classNames}
        style={style}
        onPointerDown={
          canDrag
            ? (e) => {
                if ((e.target as HTMLElement).dataset.handle) return;
                startDrag(e, id, field, 'move');
              }
            : undefined
        }
        onClick={interactive ? () => setSelectedId(id) : undefined}
        title={canDrag ? `${name}: тяни, чтобы двигать` : undefined}
      >
        {interactive && activeForTool && (
          <span className="ed-rect-label">
            <b>{name}</b>
            <em>
              {value[0]}, {value[1]} · {value[2]}×{value[3]}
            </em>
          </span>
        )}
        {canDrag &&
          selected &&
          HANDLES.map((h) => (
            <span
              key={h}
              className={`ed-handle ed-handle--${h}`}
              data-handle={h}
              onPointerDown={(e) => startDrag(e, id, field, h)}
            />
          ))}
      </div>
    );
  };

  const paintLayer = (field: Field, interactive: boolean) =>
    roomItems.map((item, i) =>
      renderRect(item.id, item.name, field, item.layout[field], interactive, selectedId === item.id, i),
    );

  const selectedFieldRect = selectedItem && selectedItem[tool];

  let cropPreviewWidth: number | undefined;
  if (selectedItem) {
    const cropAspect = (16 * selectedItem.crop[2]) / (9 * selectedItem.crop[3]);
    const frameW = 132;
    const frameH = 92;
    cropPreviewWidth = cropAspect >= frameW / frameH ? frameW : frameH * cropAspect;
  }

  const artDefaults = selectedId ? layout.itemDefaults?.[selectedId] : undefined;
  const isDefaultArt =
    Boolean(selectedItem) &&
    selectedItem?.artSrc === (selectedId ? defaultArtSrc(selectedId) : '') &&
    selectedItem?.artBlend === (artDefaults?.artBlend ?? 'normal') &&
    (!artDefaults || selectedItem?.art.every((v, i) => v === artDefaults.art[i]));

  const modeButton = (field: Field, label: string, dotClass: string, title: string) => (
    <button
      type="button"
      className={tool === field ? 'is-active' : ''}
      onClick={() => setTool(field)}
      title={title}
    >
      <i className={`ed-dot ${dotClass}`} /> {label}
    </button>
  );

  return (
    <div className="ed-app">
      <header className="ed-top">
        <div className="ed-brand">
          <span className="ed-logo" aria-hidden="true">
            ▲
          </span>
          <div>
            <strong>WLG Quest · редактор предметов</strong>
            <small>координаты в % сцены · 0–100 по X и Y</small>
          </div>
        </div>

        <div className="ed-modes" role="group" aria-label="Что двигаем">
          {modeButton('art', 'Предмет', 'ed-dot--art', 'Картинка предмета поверх фона: двигай, меняй размер и заменяй файл')}
          {modeButton('hotspot', 'Зона клика', 'ed-dot--hot', 'Жёлтая рамка — область клика в игре')}
          {modeButton('crop', 'Кадр карточки', 'ed-dot--crop', 'Голубая рамка — кадр для карточки предмета')}
        </div>

        <label className="ed-check">
          <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
          Сетка
        </label>
        <label className="ed-check">
          <input type="checkbox" checked={showRects} onChange={(e) => setShowRects(e.target.checked)} />
          Рамки
        </label>

        <div className="ed-actions">
          <button type="button" className="ed-btn" onClick={copyTable} title="Скопировать таблицу всех 36 предметов">
            Таблица
          </button>
          <a className="ed-btn" href="/" target="_blank" rel="noopener noreferrer">
            Открыть игру ↗
          </a>
          {dirty && (
            <button type="button" className="ed-btn" onClick={revertAll} title="Вернуть всё к последнему сохранению">
              Отменить правки ({dirtyCount})
            </button>
          )}
          <button type="button" className="ed-btn ed-btn--save" onClick={() => void save()} disabled={saving || !dirty}>
            {saving ? 'Сохраняем…' : dirty ? `Сохранить (${dirtyCount})` : 'Сохранено'}
          </button>
        </div>
      </header>

      {message && (
        <div className={`ed-msg ed-msg--${message.kind}`} role="status">
          <span>{message.text}</span>
          <button type="button" onClick={() => setMessage(null)} aria-label="Закрыть сообщение">
            ×
          </button>
        </div>
      )}

      <div className="ed-body">
        <aside className="ed-side">
          <p className="ed-side-title">Локации и комнаты · 22</p>
          {ZONES.map((zone) => {
            const rooms = ROOMS.filter((r) => r.zoneId === zone.id);
            return (
              <section key={zone.id} className="ed-zone" style={{ ['--zone-accent' as string]: zone.accent }}>
                <h2>
                  <span className="ed-zone-num">{zone.number}</span>
                  {zone.shortTitle}
                  <small>{rooms.length}</small>
                </h2>
                <div className="ed-rooms">
                  {rooms.map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      className={`ed-room ${r.key === room.key ? 'is-active' : ''}`}
                      onClick={() => setRoomKey(r.key)}
                    >
                      <span>{r.screenTitle}</span>
                      <i>{r.items.length}</i>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </aside>

        <main className="ed-main">
          <div className="ed-room-head">
            <div>
              <span className="ed-room-kicker">
                Локация {room.zoneNumber} · {room.zoneTitle}
              </span>
              <h1>{room.screenTitle}</h1>
            </div>
            <p>
              В комнате {room.items.length} {room.items.length === 1 ? 'предмет' : 'предмета'} · {room.hint}
            </p>
          </div>

          <div className="ed-stage-area">
            <div
              ref={stageRef}
              className={`ed-stage ${dragging ? 'is-dragging' : ''} ${showGrid ? 'has-grid' : ''}`}
              onPointerMove={onStagePointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              onPointerDown={(e) => {
                if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('ed-stage-img')) {
                  setSelectedId(null);
                }
              }}
            >
              <img className="ed-stage-img" src={room.image} alt={`${room.zoneTitle} — ${room.screenTitle}`} draggable={false} />

              {roomItems.map((item) => (
                <img
                  key={`art:${item.id}`}
                  className="ed-art-layer"
                  src={artUrl(item.layout.artSrc)}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  style={{
                    left: `${item.layout.art[0]}%`,
                    top: `${item.layout.art[1]}%`,
                    width: `${item.layout.art[2]}%`,
                    height: `${item.layout.art[3]}%`,
                    mixBlendMode:
                      item.layout.artBlend && item.layout.artBlend !== 'normal' ? item.layout.artBlend : undefined,
                  }}
                />
              ))}

              {showGrid && (
                <div className="ed-grid" aria-hidden="true">
                  {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
                    <span key={`v${n}`} className={`ed-grid-v ${n === 5 ? 'is-mid' : ''}`} style={{ left: `${n * 10}%` }} />
                  ))}
                  {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
                    <span key={`h${n}`} className={`ed-grid-h ${n === 5 ? 'is-mid' : ''}`} style={{ top: `${n * 10}%` }} />
                  ))}
                  {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((n) => (
                    <span key={`lx${n}`} className="ed-grid-lx" style={{ left: `${n}%` }}>
                      {n}
                    </span>
                  ))}
                  {[10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((n) => (
                    <span key={`ly${n}`} className="ed-grid-ly" style={{ top: `${n}%` }}>
                      {n}
                    </span>
                  ))}
                </div>
              )}

              {showRects && tool === 'art' && (
                <>
                  <div className="ed-layer ed-layer--passive">{paintLayer('hotspot', false)}</div>
                  <div className="ed-layer ed-layer--passive">{paintLayer('crop', false)}</div>
                  <div className="ed-layer">{paintLayer('art', true)}</div>
                </>
              )}
              {showRects && tool === 'hotspot' && (
                <>
                  <div className="ed-layer ed-layer--passive">{paintLayer('art', false)}</div>
                  <div className="ed-layer ed-layer--passive">{paintLayer('crop', false)}</div>
                  <div className="ed-layer">{paintLayer('hotspot', true)}</div>
                </>
              )}
              {showRects && tool === 'crop' && (
                <>
                  <div className="ed-layer ed-layer--passive">{paintLayer('art', false)}</div>
                  <div className="ed-layer ed-layer--passive">{paintLayer('hotspot', false)}</div>
                  <div className="ed-layer">{paintLayer('crop', true)}</div>
                </>
              )}
            </div>
          </div>

          <section className="ed-inspector">
            <div className="ed-items-row">
              <span className="ed-label">Предметы комнаты:</span>
              <div className="ed-item-chips">
                {roomItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`ed-chip ${selectedId === item.id ? 'is-active' : ''}`}
                    onClick={() => setSelectedId(item.id)}
                    title={item.id}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>

            {selectedItem && selectedMeta && selectedFieldRect ? (
              <div className="ed-inspector-grid">
                <div className="ed-edit-block">
                  <div className="ed-edit-head">
                    <strong>
                      {selectedMeta.name} <code>{selectedMeta.id}</code>
                    </strong>
                    <span className="ed-coords">
                      {tool === 'art' ? 'предмет' : tool === 'hotspot' ? 'зона клика' : 'кадр карточки'}:{' '}
                      {fmtRect(selectedFieldRect)}
                    </span>
                    <button type="button" className="ed-mini-btn" onClick={revertOne} title="Вернуть этот предмет к сохранённому">
                      Сбросить предмет
                    </button>
                  </div>

                  <div className="ed-art-bar">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/webp,image/jpeg,.png,.webp,.jpg,.jpeg"
                      className="ed-file-hidden"
                      aria-label="Файл картинки предмета"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file && selectedId) void replaceArt(selectedId, file);
                      }}
                    />
                    <button
                      type="button"
                      className="ed-btn ed-btn--art"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      title="Загрузить свою картинку (PNG/WebP/JPG с прозрачностью или без) — она заменит рисунок предмета"
                    >
                      {uploading ? 'Загружаю…' : 'Заменить рисунок…'}
                    </button>
                    <label
                      className="ed-check ed-cut-bg"
                      title="Автоматически вырезать однотонный фон или «шахматку» у непрозрачных PNG/JPG; картинки с настоящей прозрачностью загружаются как есть"
                    >
                      <input
                        type="checkbox"
                        checked={cutBackground}
                        disabled={uploading}
                        onChange={(e) => setCutBackground(e.target.checked)}
                      />
                      Убирать фон
                    </label>
                    <button
                      type="button"
                      className="ed-mini-btn"
                      onClick={resetArt}
                      disabled={isDefaultArt}
                      title="Вернуть исходный рисунок и его исходное положение"
                    >
                      Исходный рисунок
                    </button>
                    <label className="ed-blend">
                      <span>Наложение</span>
                      <select
                        value={selectedItem.artBlend}
                        onChange={(e) => updateItem(selectedMeta.id, { artBlend: e.target.value as ArtBlend })}
                        title="Как картинка предмета смешивается с фоном комнаты"
                      >
                        {(Object.keys(BLEND_LABELS) as ArtBlend[]).map((b) => (
                          <option key={b} value={b}>
                            {BLEND_LABELS[b]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="ed-mini-btn"
                      onClick={fitHotspotToArt}
                      title="Поставить зону клика ровно по картинке предмета"
                    >
                      Hotspot по предмету
                    </button>
                    <button
                      type="button"
                      className="ed-mini-btn"
                      onClick={fitCropToArt}
                      title="Поставить кадр карточки по картинке предмета с полями"
                    >
                      Кадр по предмету
                    </button>
                    <span className="ed-art-src" title={selectedItem.artSrc}>
                      {selectedItem.artSrc.replace(/^assets\/items\//, '')}
                    </span>
                  </div>

                  <div className="ed-input-groups">
                    <div className="ed-input-group">
                      <span className="ed-input-title">
                        <i className="ed-dot ed-dot--art" /> Предмет (картинка)
                      </span>
                      <div className="ed-nums">
                        {(['x', 'y', 'w', 'h'] as const).map((key, idx) => (
                          <NumberField
                            key={key}
                            label={key}
                            value={selectedItem.art[idx]}
                            min={idx < 2 ? 0 : 1}
                            max={100}
                            onChange={(v) => {
                              const next = [...selectedItem.art] as RectTuple;
                              next[idx] = v;
                              updateRect(selectedMeta.id, 'art', next);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="ed-input-group">
                      <span className="ed-input-title">
                        <i className="ed-dot ed-dot--hot" /> Hotspot (клик)
                      </span>
                      <div className="ed-nums">
                        {(['x', 'y', 'w', 'h'] as const).map((key, idx) => (
                          <NumberField
                            key={key}
                            label={key}
                            value={selectedItem.hotspot[idx]}
                            min={idx < 2 ? 0 : 1}
                            max={100}
                            onChange={(v) => {
                              const next = [...selectedItem.hotspot] as RectTuple;
                              next[idx] = v;
                              updateRect(selectedMeta.id, 'hotspot', next);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="ed-input-group">
                      <span className="ed-input-title">
                        <i className="ed-dot ed-dot--crop" /> Crop (карточка)
                      </span>
                      <div className="ed-nums">
                        {(['x', 'y', 'w', 'h'] as const).map((key, idx) => (
                          <NumberField
                            key={key}
                            label={key}
                            value={selectedItem.crop[idx]}
                            min={idx < 2 ? 0 : 1}
                            max={100}
                            onChange={(v) => {
                              const next = [...selectedItem.crop] as RectTuple;
                              next[idx] = v;
                              updateRect(selectedMeta.id, 'crop', next);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="ed-crop-preview">
                  <span className="ed-label">Карточка предмета</span>
                  <div className="ed-crop-frame">
                    <div className="ed-crop-shot" style={{ width: `${cropPreviewWidth}px` }}>
                      <SceneCrop image={room.image} layers={roomLayers} crop={toRect(selectedItem.crop)} />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="ed-empty">Выбери предмет на сцене или в списке выше — покажу его координаты и кадр карточки.</p>
            )}

            <p className="ed-help">
              «Предмет» — сама картинка поверх чистого фона: тяни рамку мышью, меняй размер за уголки/стороны, кнопкой
              «Заменить рисунок…» подставь свой файл. Если у картинки нет прозрачности, фон автоматически вырезается:
              однотонный или «шахматка» (как у PNG без фона), лишние поля обрезаются. Шаг — 0.5%, <b>Alt</b> — свободно,
              стрелки — сдвиг на 0.5% (<b>Shift</b> — 2%). <b>Ctrl+S</b> — сохранить. Жёлтая рамка — куда кликать в игре,
              голубая — что попадёт в карточку находки.
              {selectedIndex >= 0 && roomItems.length > 0 && (
                <>
                  {' '}
                  Предмет {selectedIndex + 1} из {roomItems.length} в комнате.
                </>
              )}
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
