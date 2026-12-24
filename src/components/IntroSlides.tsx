import { useState } from 'react';
import { HUB_IMAGE, INTRO_SLIDES, ZONES } from '../game/data';
import { ArrowRightIcon } from './Icons';

interface IntroSlidesProps {
  onDone: () => void;
}

export function IntroSlides({ onDone }: IntroSlidesProps) {
  const [index, setIndex] = useState(0);
  const slide = INTRO_SLIDES[index];
  const isLast = index === INTRO_SLIDES.length - 1;

  return (
    <div className="intro-screen">
      <div className="title-bg" style={{ backgroundImage: `url(${HUB_IMAGE})` }} aria-hidden="true" />
      <div className="title-shade" aria-hidden="true" />
      <div className="intro-card" role="dialog" aria-modal="true" aria-label="Вступление">
        <div className="intro-top">
          <span className="intro-step">
            {index + 1} / {INTRO_SLIDES.length}
          </span>
          <button type="button" className="link-btn" onClick={onDone}>
            Пропустить
          </button>
        </div>
        <p className="kicker">{slide.kicker}</p>
        <h2 className="intro-title">{slide.title}</h2>
        <p className="intro-text">{slide.text}</p>
        {slide.showZones && (
          <div className="intro-zones">
            {ZONES.map((zone) => (
              <article key={zone.id} className="intro-zone" style={{ borderColor: zone.accent }}>
                <b>{zone.shortTitle}</b>
                <small>{zone.date}</small>
                <p>{zone.memory}</p>
              </article>
            ))}
          </div>
        )}
        <div className="intro-dots" aria-hidden="true">
          {INTRO_SLIDES.map((_, i) => (
            <span key={i} className={i === index ? 'is-active' : ''} />
          ))}
        </div>
        <div className="intro-actions">
          {index > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => setIndex((i) => i - 1)}>
              Назад
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-grow"
            onClick={() => (isLast ? onDone() : setIndex((i) => i + 1))}
          >
            {isLast ? 'Погнали!' : 'Далее'}
            <ArrowRightIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
