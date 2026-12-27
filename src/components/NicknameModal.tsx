import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { NICK_MAX, NICK_MIN, isNicknameBlocked, isValidNickname, normalizeNickname } from '../game/logic';
import { CloseIcon } from './Icons';

interface NicknameModalProps {
  initial: string;
  /** true — обязательное окно при входе: без валидного ника не закрыть */
  required: boolean;
  onSave: (nickname: string) => void;
  onClose?: () => void;
}

export function NicknameModal({ initial, required, onSave, onClose }: NicknameModalProps) {
  const [value, setValue] = useState(initial);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const clean = normalizeNickname(value);
  const valid = isValidNickname(clean);
  const blocked = clean.length > 0 && isNicknameBlocked(clean);
  const len = Array.from(clean).length;

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    el.select();
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onSave(clean);
  };

  return (
    <div
      className="overlay nick-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nick-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !required) onClose?.();
      }}
    >
      <form className="modal nickname-modal" onSubmit={submit}>
        {!required && onClose && (
          <button type="button" className="modal-x" onClick={onClose} aria-label="Закрыть">
            <CloseIcon />
          </button>
        )}
        <p className="kicker">{required ? 'Вход в WLG Universe' : 'Профиль игрока'}</p>
        <h2 id="nick-title" className="modal-title">
          {required ? 'Как тебя записать в таблицу лидеров?' : 'Сменить никнейм'}
        </h2>
        <p className="item-lore">
          Представься — ник увидят в общей таблице лидеров. После финала туда попадёт время, подсказки и промахи; если
          переиграешь, в таблице останется твой лучший забег.
        </p>
        <label className="nick-label" htmlFor="nick-input">
          Никнейм
          <small>
            {len}/{NICK_MAX}
          </small>
        </label>
        <input
          ref={inputRef}
          id="nick-input"
          className="nick-input"
          name="nickname"
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value.slice(0, 48))}
          placeholder="Например, Дед Мороз"
          autoComplete="nickname"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
        />
        <p className={`nick-hint ${value.trim() && !valid ? 'is-bad' : ''}`}>
          {valid
            ? 'Отлично — можно продолжать.'
            : blocked
              ? 'Такой ник не подойдёт — выбери другой.'
              : `От ${NICK_MIN} до ${NICK_MAX} символов: буквы, цифры, пробелы и эмодзи.`}
        </p>
        <div className="modal-actions">
          <button type="submit" className="btn btn-primary btn-grow" disabled={!valid}>
            {required ? 'Войти в квартиру' : 'Сохранить ник'}
          </button>
        </div>
      </form>
    </div>
  );
}
