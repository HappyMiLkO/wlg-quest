import { HUB_IMAGE, TOTAL_ITEMS, TOTAL_SCREENS, ZONES } from '../game/data';
import { itemsWord, zonesWord } from '../game/logic';
import { ArrowRightIcon, HeartIcon, HelpIcon, TrophyIcon } from './Icons';

interface TitleScreenProps {
  hasSave: boolean;
  foundTotal: number;
  nickname: string;
  onStartNew: () => void;
  onContinue: () => void;
  onHelp: () => void;
  onArchive: () => void;
  onLeaderboard: () => void;
  onChangeNick: () => void;
}

export function TitleScreen({
  hasSave,
  foundTotal,
  nickname,
  onStartNew,
  onContinue,
  onHelp,
  onArchive,
  onLeaderboard,
  onChangeNick,
}: TitleScreenProps) {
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
          Шесть реальных воспоминаний канала — протечка в съёмной квартире, 14-летие, гавайская сходка, WLG AWARDS,
          новогодняя стримхата и ретро-министримхата — перепутались местами. Найди {TOTAL_ITEMS} {itemsWord(TOTAL_ITEMS)} в{' '}
          {ZONES.length} {zonesWord(ZONES.length)} и верни их в квартиру.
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
            <b>{ZONES.length}</b> {zonesWord(ZONES.length)}
          </span>
          <span>
            <b>{TOTAL_SCREENS}</b> комнат
          </span>
          <span>
            <b>{TOTAL_ITEMS}</b> {itemsWord(TOTAL_ITEMS)}
          </span>
          <span>
            <b>~15</b> минут
          </span>
        </div>

        {nickname && (
          <div className="title-player">
            <span>
              Игрок: <b>{nickname}</b>
            </span>
            <button type="button" className="link-btn" onClick={onChangeNick}>
              Сменить ник
            </button>
          </div>
        )}

        <div className="title-links">
          <button type="button" className="link-btn" onClick={onLeaderboard}>
            <TrophyIcon /> Таблица лидеров
          </button>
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
