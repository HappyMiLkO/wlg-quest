import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ZONES } from '../game/data';
import { isFound, itemsOnScreen, itemsWord, nextHint, roomsWord } from '../game/logic';
import { ambienceFor, playSfx, setAmbience } from '../game/sfx';
import type { ItemDef, Progress, ZoneDef } from '../game/types';
import { useStageSize } from '../hooks/useStageSize';
import { BulbIcon, CheckIcon } from './Icons';
import { Scene, type Burst, type Hotspot, type SceneLayer } from './Scene';

interface ZoneViewProps {
  zone: ZoneDef;
  progress: Progress;
  initialScreen: string;
  onBack: () => void;
  onFind: (zoneId: ZoneDef['id'], itemId: string) => void;
  onUseHint: () => void;
  onOpenFound: (itemId: string) => void;
  onMiss: () => void;
  onToast: (text: string) => void;
}

interface HintState {
  screenId: string;
  itemId: string;
}

export function ZoneView({
  zone,
  progress,
  initialScreen,
  onBack,
  onFind,
  onUseHint,
  onOpenFound,
  onMiss,
  onToast,
}: ZoneViewProps) {
  const { wrapRef, size } = useStageSize();
  const [screenId, setScreenId] = useState(initialScreen);
  const [hint, setHint] = useState<HintState | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null);
  const [memoryOpen, setMemoryOpen] = useState(true);
  const burstTimer = useRef<number | null>(null);
  const memoryBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (memoryOpen) memoryBtnRef.current?.focus();
  }, [memoryOpen]);

  useEffect(() => {
    if (!memoryOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMemoryOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [memoryOpen]);

  useEffect(() => {
    if (!hint) return;
    const t = window.setTimeout(() => setHint(null), 6000);
    return () => window.clearTimeout(t);
  }, [hint]);

  useEffect(
    () => () => {
      if (burstTimer.current) window.clearTimeout(burstTimer.current);
    },
    [],
  );

  const screen = zone.screens.find((s) => s.id === screenId) ?? zone.screens[0];

  // Эмбиент-подложка комнаты (шум воды, гирлянд, кассеты и т. п.)
  useEffect(() => {
    setAmbience(ambienceFor(zone.id, screen.id));
  }, [zone.id, screen.id]);

  const goToScreen = useCallback(
    (id: string) => {
      if (id !== screenId) playSfx('tab');
      setScreenId(id);
      setHint((prev) => (prev && prev.screenId !== id ? null : prev));
    },
    [screenId],
  );

  const handleHint = useCallback(() => {
    const h = nextHint(progress, zone.id, screenId);
    if (!h) {
      playSfx('error');
      onToast('В этой локации всё найдено — возвращайся в квартиру.');
      return;
    }
    const target = zone.screens.find((s) => s.id === h.screenId);
    setScreenId(h.screenId);
    setHint({ screenId: h.screenId, itemId: h.itemId });
    onUseHint();
    if (h.otherScreen && target) {
      onToast(`Подсказка: комната «${target.title}» — присмотрись к подсвеченному месту.`);
    } else {
      onToast('Подсказка: присмотрись к подсвеченному месту.');
    }
  }, [onToast, onUseHint, progress, screenId, zone.screens, zone.id]);

  const handleFind = useCallback(
    (item: ItemDef) => {
      setHint(null);
      const b: Burst = {
        id: Date.now(),
        x: item.hotspot.x + item.hotspot.w / 2,
        y: item.hotspot.y + item.hotspot.h / 2,
      };
      setBurst(b);
      if (burstTimer.current) window.clearTimeout(burstTimer.current);
      burstTimer.current = window.setTimeout(() => setBurst(null), 1000);
      onFind(zone.id, item.id);
    },
    [onFind, zone.id],
  );

  const screenItems = itemsOnScreen(zone.id, screen.id);
  const layers: SceneLayer[] = screenItems.map((item) => ({
    key: item.id,
    src: item.artSrc,
    rect: item.art,
    blend: item.artBlend,
  }));

  const hotspots: Hotspot[] = screenItems
    .filter((item) => !isFound(progress, zone.id, item.id))
    .map((item) => ({
      key: item.id,
      rect: item.hotspot,
      label: item.name,
      hint: hint?.screenId === screen.id && hint.itemId === item.id,
      onSelect: () => handleFind(item),
    }));

  return (
    <>
      <div className="stage-fit" ref={wrapRef}>
        <div
          className="stage"
          style={
            {
              width: size.w || undefined,
              height: size.h || undefined,
              '--u': size.w / 100,
              '--accent': zone.accent,
            } as CSSProperties
          }
        >
          <Scene
            image={screen.image}
            alt={`${zone.title} — ${screen.title}`}
            layers={layers}
            hotspots={hotspots}
            onMiss={onMiss}
            burst={burst}
          />
          <div className="scene-caption">
            <span className="scene-caption-zone">{zone.title}</span>
            <span className="scene-caption-room">{screen.title}</span>
          </div>
        </div>
      </div>

      <div className="under-stage zone-under" style={{ maxWidth: size.w || undefined }}>
        <p className="memory-strip" style={{ '--accent': zone.accent } as CSSProperties}>
          <span className="memory-strip-label">Воспоминание</span>
          <span className="memory-strip-text">{screen.memory}</span>
        </p>
        <div className="rooms-row">
          <div className="rooms" role="tablist" aria-label="Комнаты локации">
            {zone.screens.map((s) => {
              const items = itemsOnScreen(zone.id, s.id);
              const found = items.filter((i) => isFound(progress, zone.id, i.id)).length;
              const allDone = found === items.length;
              const hasHint = hint?.screenId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={s.id === screen.id}
                  className={`room-tab ${s.id === screen.id ? 'is-active' : ''} ${allDone ? 'is-done' : ''}`}
                  onClick={() => goToScreen(s.id)}
                >
                  <span>{s.title}</span>
                  {allDone ? (
                    <CheckIcon className="room-check" />
                  ) : (
                    <i className="room-dot" aria-label="есть ненайденные предметы" />
                  )}
                  {hasHint && <em className="room-hint">!</em>}
                </button>
              );
            })}
          </div>
          <button type="button" className="btn btn-hint" onClick={handleHint} aria-label="Подсказка" title="Подсказать, где искать">
            <BulbIcon />
            <span>Подсказка</span>
          </button>
        </div>

        <div className="checklist" aria-label="Предметы локации">
          {zone.items.map((item) => {
            const f = isFound(progress, zone.id, item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={`check-chip ${f ? 'is-found' : ''}`}
                disabled={!f}
                onClick={() => onOpenFound(item.id)}
                title={f ? 'Открыть историю предмета' : 'Ещё не найден'}
              >
                {f ? <CheckIcon /> : <span className="chip-dot" aria-hidden="true" />}
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>

        <button type="button" className="link-btn back-link" onClick={onBack}>
          ← Вернуться в WLG Universe
        </button>
      </div>

      {memoryOpen && (
        <div
          className="overlay memory-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="zone-memory-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMemoryOpen(false);
          }}
        >
          <div className="modal memory-modal" style={{ '--accent': zone.accent } as CSSProperties}>
            <p className="kicker">
              Воспоминание {zone.number} из {ZONES.length} · {zone.date}
            </p>
            <h2 id="zone-memory-title" className="modal-title">
              {zone.title}
            </h2>
            <p className="memory-label">Как это было</p>
            <blockquote className="memory-quote">{zone.memory}</blockquote>
            <p className="memory-note">
              {zone.tagline}. Внутри — {zone.screens.length} {roomsWord(zone.screens.length)} и {zone.items.length}{' '}
              {itemsWord(zone.items.length)}; в каждой комнате ждёт своё короткое воспоминание.
            </p>
            <div className="modal-actions">
              <button
                ref={memoryBtnRef}
                type="button"
                className="btn btn-primary btn-grow"
                onClick={() => setMemoryOpen(false)}
              >
                Войти в воспоминание
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
