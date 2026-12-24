import { useEffect, useRef } from 'react';
import { TOTAL_ITEMS, TOTAL_SCREENS, ZONES } from '../game/data';
import { CloseIcon } from './Icons';

interface HelpModalProps {
  onClose: () => void;
}

export function HelpModal({ onClose }: HelpModalProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    btnRef.current?.focus();
  }, []);

  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal help-modal">
        <button type="button" className="modal-x" onClick={onClose} aria-label="Закрыть">
          <CloseIcon />
        </button>
        <p className="kicker">Инструктаж перед эфиром</p>
        <h2 id="help-title" className="modal-title">
          Как играть
        </h2>
        <ul className="help-list">
          <li>
            <b>Цель.</b> В WLG Universe перепутались {ZONES.length} воспоминания канала. В каждой локации — 5 комнат и
            6 спрятанных предметов, всего {TOTAL_ITEMS} на {TOTAL_SCREENS} экранах. Найди все — и эфир спасён.
          </li>
          <li>
            <b>Поиск.</b> Кликай мышью или тапай по предметам прямо на сцене. Список того, что ищем в локации, — под
            сценой. Найденные предметы можно открыть и перечитать их историю.
          </li>
          <li>
            <b>Комнаты.</b> Переключаются вкладками под сценой. Точка на вкладке — в комнате ещё есть что искать,
            галочка — всё найдено.
          </li>
          <li>
            <b>Подсказка.</b> Кнопка с лампочкой подсветит предмет в текущей комнате или переведёт в нужную. Таймера
            нет, подсказок сколько угодно — но они попадут в итоговую статистику.
          </li>
          <li>
            <b>Музыка.</b> В хабе и каждой локации звучит своя нейро-песня: «Дерзкие пиратские песни от нейросети»
            (шортс канала) и треки от Suno AI из «Лучших моментов за июнь». Кнопка с динамиком выключает и музыку, и
            звуки.
          </li>
          <li>
            <b>Воспоминания.</b> В начале каждой локации и в каждой комнате показываются короткие воспоминания —
            реальные цитаты из постов канала о том, как всё было.
          </li>
          <li>
            <b>Пасхалки.</b> После прохождения локации открываются реальные кадры из Telegram-канала. А ещё в
            квартире можно потыкать в кружку, роутер, рамку с фанартом, наушники, мышку и коробки.
          </li>
          <li>
            <b>Сохранение.</b> Прогресс хранится в браузере: можно закрыть вкладку и продолжить позже.
          </li>
        </ul>
        <div className="modal-actions">
          <button ref={btnRef} type="button" className="btn btn-primary btn-grow" onClick={onClose}>
            Всё понятно, погнали
          </button>
        </div>
      </div>
    </div>
  );
}
