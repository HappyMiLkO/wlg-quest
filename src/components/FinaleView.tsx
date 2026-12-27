import type { CSSProperties } from 'react';
import { HUB_IMAGE, TOTAL_ITEMS, ZONES } from '../game/data';
import {
  buildShareText,
  elapsedMs,
  formatDuration,
  isZoneComplete,
  normalizeNickname,
  totalFound,
} from '../game/logic';
import type { Progress } from '../game/types';
import { ArtifactIcon } from './ArtifactIcon';
import { HeartIcon, TrophyIcon } from './Icons';

export type SubmitState = 'idle' | 'sending' | 'server' | 'kept' | 'local';

interface FinaleViewProps {
  progress: Progress;
  now: number;
  submitState: SubmitState;
  onReplay: () => void;
  onOpenArchive: () => void;
  onOpenLeaderboard: () => void;
  onToast: (text: string) => void;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* попробуем запасной способ */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function FinaleView({
  progress,
  now,
  submitState,
  onReplay,
  onOpenArchive,
  onOpenLeaderboard,
  onToast,
}: FinaleViewProps) {
  const found = totalFound(progress);
  const time = formatDuration(elapsedMs(progress, now));
  const nick = normalizeNickname(progress.nickname);
  const submitLine =
    submitState === 'sending'
      ? 'Отправляем результат в таблицу лидеров…'
      : submitState === 'server'
        ? 'Результат ушёл в общую таблицу лидеров на happymilko.site.'
        : submitState === 'kept'
          ? 'В общей таблице уже есть твой результат получше — он и остался.'
          : submitState === 'local'
            ? 'Сервер недоступен — результат сохранён в локальном зачёте этого браузера (отправим, когда связь появится).'
            : progress.submittedAt !== null
              ? 'Результат этого забега уже учтён в таблице лидеров.'
              : '';

  const share = async () => {
    const ok = await copyText(buildShareText(progress, Date.now()));
    onToast(ok ? 'Итог скопирован — можно хвастаться в чате!' : 'Не получилось скопировать автоматически — выдели текст ниже');
  };

  return (
    <div className="finale">
      <div className="title-bg" style={{ backgroundImage: `url(${HUB_IMAGE})` }} aria-hidden="true" />
      <div className="title-shade finale-shade" aria-hidden="true" />
      <div className="finale-inner">
        <p className="kicker">30 декабря · эфир начинается</p>
        <h1 className="finale-title">
          Эфир <span>спасён!</span>
        </h1>
        <p className="finale-lead">
          Все {TOTAL_ITEMS} артефактов найдены и возвращены в WLG Universe. Воспоминания снова на своих местах: аквапарк
          закрыт на просушку, награды WLG Awards вручены, гирлянды с гавайской сходки развешаны, торт на 14-летие канала
          наконец можно резать, ёлка со стримхаты наряжена, а кассета «Вперёд в прошлое» перемотана в начало. Чат требует
          зрелищ — и он их получит.
        </p>

        <div className="finale-stats">
          <div className="stat">
            <small>Найдено</small>
            <b>
              {found}/{TOTAL_ITEMS}
            </b>
          </div>
          <div className="stat">
            <small>Время</small>
            <b>{time}</b>
          </div>
          <div className="stat">
            <small>Подсказок</small>
            <b>{progress.hints}</b>
          </div>
          <div className="stat">
            <small>Промахов</small>
            <b>{progress.misses}</b>
          </div>
        </div>

        {nick && (
          <p className="finale-player">
            Игрок: <b>{nick}</b>
            {submitLine ? ` · ${submitLine}` : ''}
          </p>
        )}

        <div className="finale-museum">
          {ZONES.map((zone) => {
            const done = isZoneComplete(progress, zone.id);
            return (
              <div
                key={zone.id}
                className={`finale-artifact ${done ? 'is-open' : ''}`}
                style={{ '--accent': zone.accent } as CSSProperties}
              >
                <span>{done ? <ArtifactIcon zone={zone.id} /> : '·'}</span>
                <b>{zone.complete.reward}</b>
                <small>{zone.title}</small>
              </div>
            );
          })}
        </div>

        <blockquote className="finale-quote">
          «{progress.hints === 0 ? 'Без единой подсказки. Джарвис бы гордился, если бы не был в бане.' : progress.hints <= 4 ? 'Пара подсказок — и ни одного лишнего клика мимо. Красиво.' : 'Главное — результат, а не количество кликов в молоко. Так и передадим чату.'}»
        </blockquote>

        <div className="finale-actions">
          <button type="button" className="btn btn-primary btn-xl" onClick={share}>
            <HeartIcon /> Скопировать итог
          </button>
          <button type="button" className="btn btn-ghost btn-xl" onClick={onOpenLeaderboard}>
            <TrophyIcon /> Таблица лидеров
          </button>
          <button type="button" className="btn btn-ghost btn-xl" onClick={onOpenArchive}>
            Архивные кадры
          </button>
          <button type="button" className="btn btn-ghost btn-xl" onClick={onReplay}>
            Сыграть ещё раз
          </button>
        </div>

        <p className="finale-credits">
          Спасибо, что играл(а)! «WELOVEGAMES: Квартирный вопрос» — фанатский квест к конкурсу ИИ-работ. Сцены
          сгенерированы локальной нейросетью SDXL, реальные кадры — из открытого канала{' '}
          <a href="https://t.me/welovegames" target="_blank" rel="noopener noreferrer">
            t.me/welovegames
          </a>
          .
        </p>
      </div>
    </div>
  );
}
