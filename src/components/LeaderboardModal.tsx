import { useCallback, useEffect, useRef, useState } from 'react';
import { getLeaderboard, syncLocalEntries } from '../game/leaderboard';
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
  | { status: 'ready'; entries: LeaderboardEntry[]; source: LeaderboardSource; total: number; synced: number }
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
    void (async () => {
      // Сначала досылаем результаты, отложенные в офлайне, потом читаем таблицу.
      let synced = 0;
      try {
        synced = await syncLocalEntries();
      } catch {
        synced = 0;
      }
      try {
        const res = await getLeaderboard();
        if (aliveRef.current) {
          setState({ status: 'ready', entries: res.entries, source: res.source, total: res.total, synced });
        }
      } catch {
        if (aliveRef.current) setState({ status: 'error' });
      }
    })();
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
  if (ownIndex < 0 && ownNick) ownIndex = entries.findIndex((e) => e.nickname.toLowerCase() === ownNick.toLowerCase());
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
          Лучшие забеги: время, подсказки, промахи. Один ник — один лучший результат.{' '}
          {ownNick ? `Твой ник: ${ownNick}.` : 'Ник появится здесь после входа.'}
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
            {state.synced > 0 && (
              <p className="lb-synced">
                Отправлено в общую таблицу отложенных результатов: <b>{state.synced}</b>.
              </p>
            )}
            {own && (
              <p className="lb-own">
                Твой лучший результат: <b>{ownIndex + 1}-е место</b> из {entries.length} · {formatDuration(own.timeMs)} ·
                подсказок: {own.hints} · промахов: {own.misses}
              </p>
            )}
            {entries.length === 0 ? (
              <p className="lb-state">
                {state.source === 'server'
                  ? 'Пока пусто. Пройди игру целиком — и твой забег станет первым в общей таблице.'
                  : 'Пока пусто. Пройди игру целиком — и твой забег появится в локальной таблице этого браузера.'}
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
                    {entries.map((e, i) => {
                      const isMe = Boolean(own && e.id === own.id);
                      return (
                        <tr
                          key={e.id}
                          className={`${isMe ? 'is-me' : ''} ${i < 3 ? 'is-top' : ''}`.trim()}
                        >
                          <td>{i + 1}</td>
                          <td className="lb-nick">
                            <span className="lb-nick-text">{e.nickname}</span>
                            {isMe && <span className="lb-tag is-me">ты</span>}
                            {e.local && (
                              <span
                                className="lb-tag is-local"
                                title="Результат сохранён в этом браузере и ещё не ушёл на сервер"
                              >
                                локально
                              </span>
                            )}
                          </td>
                          <td>{formatDuration(e.timeMs)}</td>
                          <td>{e.hints}</td>
                          <td>{e.misses}</td>
                          <td className="lb-date">{formatDate(e.date)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className={`lb-source ${state.source === 'local' ? 'is-local' : ''}`}>
              {state.source === 'server'
                ? `Общий зачёт: happymilko.site · участников: ${state.total}${state.total > entries.length ? ` · показан топ-${entries.length}` : ''}`
                : 'Локальный зачёт: только результаты этого браузера — общий сервер сейчас недоступен. Отправим, когда связь появится.'}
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
