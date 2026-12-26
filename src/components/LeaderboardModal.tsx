import { useCallback, useEffect, useRef, useState } from 'react';
import { getLeaderboard } from '../game/leaderboard';
import type { LeaderboardSource } from '../game/leaderboard';
import { formatDuration, normalizeNickname } from '../game/logic';
import type { LeaderboardEntry } from '../game/types';
import { CloseIcon } from './Icons';

interface LeaderboardModalProps {
  onClose: () => void;
  nickname: string;
  /** id только что отправленного забега (если есть) */
  ownId?: string | null;
}

type State =
  | { status: 'loading' }
  | { status: 'ready'; entries: LeaderboardEntry[]; source: LeaderboardSource }
  | { status: 'error' };

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

export function LeaderboardModal({ onClose, nickname, ownId }: LeaderboardModalProps) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const aliveRef = useRef(true);

  const load = useCallback(() => {
    setState({ status: 'loading' });
    getLeaderboard()
      .then((res) => {
        if (aliveRef.current) setState({ status: 'ready', entries: res.entries, source: res.source });
      })
      .catch(() => {
        if (aliveRef.current) setState({ status: 'error' });
      });
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    load();
    btnRef.current?.focus();
    return () => {
      aliveRef.current = false;
    };
  }, [load]);

  const ownNick = normalizeNickname(nickname);
  const entries = state.status === 'ready' ? state.entries : [];
  let ownIndex = -1;
  if (ownId) ownIndex = entries.findIndex((e) => e.id === ownId);
  if (ownIndex < 0 && ownNick) ownIndex = entries.findIndex((e) => e.nickname === ownNick);
  const own = ownIndex >= 0 ? entries[ownIndex] : null;

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lb-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal leaderboard-modal">
        <button type="button" className="modal-x" onClick={onClose} aria-label="Закрыть">
          <CloseIcon />
        </button>
        <p className="kicker">Таблица лидеров · 6 локаций, 36 предметов</p>
        <h2 id="lb-title" className="modal-title">
          Кто быстрее спас эфир
        </h2>
        <p className="lb-sub">
          Лучшие забеги: время, подсказки, промахи. {ownNick ? `Твой ник: ${ownNick}.` : 'Ник появится здесь после входа.'}
        </p>

        {state.status === 'loading' && <p className="lb-state">Загружаем результаты…</p>}
        {state.status === 'error' && (
          <p className="lb-state is-bad">
            Не получилось загрузить таблицу. Попробуй обновить.{' '}
            <button type="button" className="link-btn" onClick={load}>
              Обновить
            </button>
          </p>
        )}

        {state.status === 'ready' && (
          <>
            {own && (
              <p className="lb-own">
                Твой результат: <b>{ownIndex + 1}-е место</b> из {entries.length} · {formatDuration(own.timeMs)} · подсказок:{' '}
                {own.hints} · промахов: {own.misses}
              </p>
            )}
            {entries.length === 0 ? (
              <p className="lb-state">
                Пока пусто. Пройди игру целиком — и твой забег станет первым в таблице (если сервер недоступен из этой
                сети, результат сохранится в этом браузере).
              </p>
            ) : (
              <div className="lb-table-wrap">
                <table className="lb-table">
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">Ник</th>
                      <th scope="col">Время</th>
                      <th scope="col">Подсказки</th>
                      <th scope="col">Промахи</th>
                      <th scope="col" className="lb-date">Дата</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((e, i) => (
                      <tr key={e.id} className={own && e.id === own.id ? 'is-me' : ''}>
                        <td>{i + 1}</td>
                        <td className="lb-nick">{e.nickname}</td>
                        <td>{formatDuration(e.timeMs)}</td>
                        <td>{e.hints}</td>
                        <td>{e.misses}</td>
                        <td className="lb-date">{formatDate(e.date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className={`lb-source ${state.source === 'local' ? 'is-local' : ''}`}>
              {state.source === 'server'
                ? 'Общий зачёт: happymilko.site + результаты этого браузера.'
                : 'Локальный зачёт: только результаты этого браузера — общий сервер сейчас недоступен.'}
            </p>
          </>
        )}

        <div className="modal-actions">
          <button ref={btnRef} type="button" className="btn btn-primary btn-grow" onClick={onClose}>
            Закрыть таблицу
          </button>
          {state.status === 'ready' && (
            <button type="button" className="btn btn-ghost" onClick={load}>
              Обновить
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
