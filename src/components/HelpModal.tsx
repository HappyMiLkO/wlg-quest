import { useEffect, useRef } from 'react';
import { TOTAL_ITEMS, TOTAL_SCREENS, ZONES } from '../game/data';
import { memoriesWord } from '../game/logic';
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
            <b>Цель.</b> В WLG Universe перепутались {ZONES.length} {memoriesWord(ZONES.length)} канала. В каждой локации — 5
            комнат и 6 спрятанных предметов, всего {TOTAL_ITEMS} на {TOTAL_SCREENS} экранах. Найди все — и эфир спасён.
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
            <b>Музыка и звук.</b> У хаба и каждой локации своя тема: фрагменты реальных нейро-песен канала (Suno AI) и
            оригинальные инструментальные темы, написанные для игры. Плюс шумовые эмбиент-подложки комнат (вода, гирлянды,
            кассета, прибой) и синтезированные звуки событий. Кнопка с динамиком выключает всё разом.
          </li>
          <li>
            <b>Воспоминания.</b> В начале каждой локации, строкой под сценой и при смене комнаты показываются короткие
            воспоминания — реальные цитаты из постов канала о том, как всё было.
          </li>
          <li>
            <b>Никнейм и таблица лидеров.</b> При входе нужно представиться. После финала время, подсказки и промахи
            уходят в общую таблицу на happymilko.site (один ник — один лучший результат); она же открывается с зеркала
            на GitHub Pages. Если сервер недоступен, результат сохранится в этом браузере и досылается при следующем
            открытии таблицы. Ник можно сменить на титульном экране.
          </li>
          <li>
            <b>Пасхалки.</b> После прохождения локации открываются реальные кадры из Telegram-канала. А ещё на рабочем
            месте можно потыкать в кружку с сердцем, геймпад, клавиатуру, блокнот и смартфон.
          </li>
          <li>
            <b>Сохранение.</b> Прогресс и ник хранятся в браузере (localStorage): можно закрыть вкладку и продолжить
            позже.
          </li>
          <li>
            <b>Клавиатура.</b> Tab — перейти по кнопкам, Enter — нажать, Esc — закрыть окно, подсказку или карточку.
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
