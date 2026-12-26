import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { ZONES } from '../game/data';
import type { ZoneDef } from '../game/types';
import { ArtifactIcon } from './ArtifactIcon';

interface ZoneCompleteModalProps {
  zone: ZoneDef;
  /** Все локации пройдены — можно выходить в финал */
  allDone: boolean;
  onHome: () => void;
  onExplore: () => void;
  onFinale: () => void;
}

export function ZoneCompleteModal({ zone, allDone, onHome, onExplore, onFinale }: ZoneCompleteModalProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    btnRef.current?.focus();
  }, []);

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zone-complete-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onExplore();
      }}
    >
      <div className="modal complete-modal" style={{ '--accent': zone.accent } as CSSProperties}>
        <div className="complete-burst" aria-hidden="true">
          <ArtifactIcon zone={zone.id} />
        </div>
        <p className="kicker">
          Локация {zone.number} из {ZONES.length} · все предметы найдены
        </p>
        <h2 id="zone-complete-title" className="modal-title">
          {zone.complete.title}
        </h2>
        <p className="item-lore">{zone.complete.text}</p>

        <div className="reward-card">
          <span className="reward-icon">
            <ArtifactIcon zone={zone.id} />
          </span>
          <div>
            <small>Артефакт в коллекцию</small>
            <b>{zone.complete.reward}</b>
          </div>
        </div>

        {zone.archive.length > 0 && (
          <div className="archive">
            <h3 className="archive-title">
              Реальные кадры с ивента <small>пасхалки из t.me/welovegames</small>
            </h3>
            <div className="archive-row">
              {zone.archive.map((photo) => (
                <figure key={photo.src} className="archive-item">
                  <img src={photo.src} alt={photo.caption} loading="lazy" />
                  <figcaption>
                    {photo.caption}{' '}
                    <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer">
                      Пост в Telegram ↗
                    </a>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        )}

        <div className="modal-actions">
          {allDone ? (
            <button ref={btnRef} type="button" className="btn btn-primary btn-grow" onClick={onFinale}>
              Выйти в эфир
            </button>
          ) : (
            <button ref={btnRef} type="button" className="btn btn-primary btn-grow" onClick={onHome}>
              Вернуться в WLG Universe
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onExplore}>
            Осмотреть комнаты
          </button>
        </div>
      </div>
    </div>
  );
}
