import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { ZONES } from '../game/data';
import { CloseIcon } from './Icons';

interface ArchiveModalProps {
  onClose: () => void;
}

export function ArchiveModal({ onClose }: ArchiveModalProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    btnRef.current?.focus();
  }, []);

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="archive-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal archive-modal">
        <button type="button" className="modal-x" onClick={onClose} aria-label="Закрыть">
          <CloseIcon />
        </button>
        <p className="kicker">Пасхалки · реальные кадры</p>
        <h2 id="archive-title" className="modal-title">
          Архив канала
        </h2>
        <p className="item-lore">
          Все сцены игры нарисованы локальной нейросетью SDXL по мотивам ивентов WELOVEGAMES, а здесь — настоящие кадры из
          открытого Telegram-канала, которые стали референсами и пасхалками: от аквапарка и WLG AWARDS до новогодней
          стримхаты и ретро-министримхаты.
        </p>
        {ZONES.map((zone) => (
          <section key={zone.id} className="archive-section" style={{ '--accent': zone.accent } as CSSProperties}>
            <h3 className="archive-title">
              {zone.title} <small>{zone.date}</small>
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
          </section>
        ))}
        <div className="modal-actions">
          <button ref={btnRef} type="button" className="btn btn-primary btn-grow" onClick={onClose}>
            Закрыть архив
          </button>
        </div>
      </div>
    </div>
  );
}
