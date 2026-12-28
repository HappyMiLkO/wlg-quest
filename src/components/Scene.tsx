import { useCallback, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { ArtBlend, Rect } from '../game/types';

export interface Hotspot {
  key: string;
  rect: Rect;
  label: string;
  /** Пульсирующая подсказка */
  hint?: boolean;
  onSelect: () => void;
}

export interface Burst {
  id: number;
  x: number;
  y: number;
}

/** Слой предмета поверх чистого фона комнаты. */
export interface SceneLayer {
  key: string;
  src: string;
  rect: Rect;
  blend?: ArtBlend;
}

interface SceneProps {
  image: string;
  alt: string;
  layers?: SceneLayer[];
  hotspots: Hotspot[];
  onMiss?: (xPct: number, yPct: number) => void;
  burst?: Burst | null;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
}

let rippleSeq = 0;

function layerStyle(rect: Rect, blend?: ArtBlend): CSSProperties {
  return {
    left: `${rect.x}%`,
    top: `${rect.y}%`,
    width: `${rect.w}%`,
    height: `${rect.h}%`,
    mixBlendMode: blend && blend !== 'normal' ? blend : undefined,
  };
}

/** Слои предметов в координатах сцены (родитель должен быть position: relative). */
export function SceneLayers({ layers }: { layers: SceneLayer[] }) {
  return (
    <>
      {layers.map((l) => (
        <img
          key={l.key}
          className="scene-layer"
          src={l.src}
          alt=""
          aria-hidden="true"
          draggable={false}
          style={layerStyle(l.rect, l.blend)}
        />
      ))}
    </>
  );
}

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

/** Вырезает из сцены (фон + слои предметов) прямоугольник crop — для карточки находки. */
export function SceneCrop({ image, layers, crop }: { image: string; layers: SceneLayer[]; crop: Rect }) {
  const w = clamp(crop.w, 1, 100);
  const h = clamp(crop.h, 1, 100);
  const x = clamp(crop.x, 0, 100 - w);
  const y = clamp(crop.y, 0, 100 - h);
  return (
    <div className="scene-crop" style={{ aspectRatio: `${16 * w} / ${9 * h}` }}>
      <div
        className="scene-crop-inner"
        style={{
          width: `${10000 / w}%`,
          height: `${10000 / h}%`,
          left: `${(-x / w) * 100}%`,
          top: `${(-y / h) * 100}%`,
        }}
      >
        <img className="scene-crop-bg" src={image} alt="" draggable={false} />
        <SceneLayers layers={layers} />
      </div>
    </div>
  );
}

export function Scene({ image, alt, layers = [], hotspots, onMiss, burst }: SceneProps) {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [loaded, setLoaded] = useState(false);
  const lastMissRef = useRef(0);

  const handleBackgroundClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      const id = ++rippleSeq;
      setRipples((prev) => [...prev.slice(-4), { id, x, y }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 650);
      const now = Date.now();
      if (onMiss && now - lastMissRef.current > 450) {
        lastMissRef.current = now;
        onMiss(x, y);
      }
    },
    [onMiss],
  );

  return (
    <div className={`scene ${loaded ? 'is-loaded' : ''}`} onClick={handleBackgroundClick}>
      <img
        key={image}
        className="scene-img"
        src={image}
        alt={alt}
        draggable={false}
        onLoad={() => setLoaded(true)}
      />
      {!loaded && (
        <div className="scene-loader" aria-hidden="true">
          <span />
        </div>
      )}
      <SceneLayers layers={layers} />
      {hotspots.map((h) => (
        <button
          key={h.key}
          type="button"
          className={`hotspot ${h.hint ? 'is-hint' : ''}`}
          style={{
            left: `${h.rect.x}%`,
            top: `${h.rect.y}%`,
            width: `${h.rect.w}%`,
            height: `${h.rect.h}%`,
          }}
          aria-label={h.label}
          onClick={(e) => {
            e.stopPropagation();
            h.onSelect();
          }}
        />
      ))}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="ripple"
          style={{ left: `${r.x}%`, top: `${r.y}%` }}
          aria-hidden="true"
        />
      ))}
      {burst && (
        <span
          key={burst.id}
          className="burst"
          style={{ left: `${burst.x}%`, top: `${burst.y}%` }}
          aria-hidden="true"
        >
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
    </div>
  );
}
