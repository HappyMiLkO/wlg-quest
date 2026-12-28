import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { ItemDef, ZoneDef } from '../game/types';
import { itemsOnScreen } from '../game/logic';
import { SceneCrop, type SceneLayer } from './Scene';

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

  const layers: SceneLayer[] = itemsOnScreen(zone.id, item.screen).map((it) => ({
    key: it.id,
    src: it.artSrc,
    rect: it.art,
    blend: it.artBlend,
  }));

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
        <div className="item-visual" role="img" aria-label={item.name}>
          {screen && <SceneCrop image={screen.image} layers={layers} crop={item.crop} />}
        </div>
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
