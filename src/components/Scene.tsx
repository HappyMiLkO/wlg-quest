import { useCallback, useRef, useState } from 'react';
import type { Rect } from '../game/types';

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

interface SceneProps {
  image: string;
  alt: string;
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

export function Scene({ image, alt, hotspots, onMiss, burst }: SceneProps) {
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
