import { HUB_IMAGE, TOTAL_ITEMS, TOTAL_SCREENS, ZONES } from '../game/data';
import { itemsWord } from '../game/logic';
import { ArrowRightIcon, HeartIcon, HelpIcon } from './Icons';

interface TitleScreenProps {
  hasSave: boolean;
  foundTotal: number;
  onStartNew: () => void;
  onContinue: () => void;
  onHelp: () => void;
  onArchive: () => void;
}

export function TitleScreen({ hasSave, foundTotal, onStartNew, onContinue, onHelp, onArchive }: TitleScreenProps) {
  return (
    <div className="title-screen">
      <div className="title-bg" style={{ backgroundImage: `url(${HUB_IMAGE})` }} aria-hidden="true" />
      <div className="title-shade" aria-hidden="true" />
      <div className="title-content">
        <p className="title-kicker">Фанатский квест к конкурсу ИИ-работ · эфир 30 декабря 2026</p>
        <div className="title-logo">
          <span className="title-heart">
            <HeartIcon />
          </span>
          <span className="title-brand">WELOVEGAMES</span>
        </div>
        <h1 className="title-name">
          Квартирный <span>вопрос</span>
        </h1>
        <p className="title-lead">
          Четыре реальных воспоминания канала — аквапарк, WLG AWARDS, гавайская сходка и 14-летие — перепутались
          местами. Найди {TOTAL_ITEMS} {itemsWord(TOTAL_ITEMS)} в {ZONES.length} локациях и верни их в квартиру.
        </p>

        <div className="title-actions">
          {hasSave && (
            <button type="button" className="btn btn-primary btn-xl" onClick={onContinue}>
              Продолжить
              <span className="btn-badge">
                {foundTotal}/{TOTAL_ITEMS}
              </span>
            </button>
          )}
          <button
            type="button"
            className={`btn btn-xl ${hasSave ? 'btn-ghost' : 'btn-primary'}`}
            onClick={onStartNew}
          >
            {hasSave ? 'Начать заново' : 'Начать расследование'}
            <ArrowRightIcon />
          </button>
        </div>

        <div className="title-meta">
          <span>
            <b>{ZONES.length}</b> локации
          </span>
          <span>
            <b>{TOTAL_SCREENS}</b> комнат
          </span>
          <span>
            <b>{TOTAL_ITEMS}</b> {itemsWord(TOTAL_ITEMS)}
          </span>
          <span>
            <b>~10</b> минут
          </span>
        </div>

        <div className="title-links">
          <button type="button" className="link-btn" onClick={onHelp}>
            <HelpIcon /> Как играть
          </button>
          <button type="button" className="link-btn" onClick={onArchive}>
            Архивные кадры из Telegram
          </button>
        </div>
      </div>
      <p className="title-foot">
        Неофициальный фанатский проект. Кадры для пасхалок — из открытого канала t.me/welovegames.
      </p>
    </div>
  );
}
