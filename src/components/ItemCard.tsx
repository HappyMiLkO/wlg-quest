import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { ItemDef, Rect, ZoneDef } from '../game/types';

export function itemCropStyle(image: string, crop: Rect): CSSProperties {
  const w = Math.max(1, Math.min(100, crop.w));
  const h = Math.max(1, Math.min(100, crop.h));
  const x = Math.max(0, Math.min(100 - w, crop.x));
  const y = Math.max(0, Math.min(100 - h, crop.y));
  return {
    backgroundImage: `url(${image})`,
    backgroundSize: `${10000 / w}% ${10000 / h}%`,
    backgroundPosition: `${w >= 100 ? 0 : (x / (100 - w)) * 100}% ${h >= 100 ? 0 : (y / (100 - h)) * 100}%`,
    aspectRatio: `${16 * w} / ${9 * h}`,
  };
}

interface ItemCardProps {
  zone: ZoneDef;
  item: ItemDef;
  mode: 'new' | 'read';
  onClose: () => void;
}

export function ItemCard({ zone, item, mode, onClose }: ItemCardProps) {
  const screen = zone.screens.find((s) => s.id === item.screen);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    btnRef.current?.focus();
  }, [item.id, mode]);

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-card-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal item-card" style={{ '--accent': zone.accent } as CSSProperties}>
        <p className="kicker">
          {mode === 'new' ? 'Предмет найден' : 'Из коллекции'} · {zone.title}
          {screen ? ` · ${screen.title}` : ''}
        </p>
        <h2 id="item-card-title" className="modal-title">
          {item.name}
        </h2>
        <div className="item-visual" style={itemCropStyle(screen?.image ?? '', item.crop)} role="img" aria-label={item.name} />
        <p className="item-lore">{item.lore}</p>
        <div className="modal-actions">
          <button ref={btnRef} type="button" className="btn btn-primary btn-grow" onClick={onClose}>
            {mode === 'new' ? 'Забрать в коллекцию' : 'Закрыть'}
          </button>
        </div>
      </div>
    </div>
  );
}
