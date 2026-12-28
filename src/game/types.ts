export type ZoneId = 'aqua' | 'awards' | 'meetup' | 'birthday' | 'stream' | 'retro';

/** Прямоугольник в процентах от размеров сцены (0–100). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Режим наложения слоя предмета на фон комнаты. */
export type ArtBlend = 'normal' | 'screen' | 'multiply';

export interface ItemDef {
  id: string;
  name: string;
  /** id экрана, на котором спрятан предмет */
  screen: string;
  /** Короткая история предмета — открывается после находки */
  lore: string;
  /** Зона клика на сцене */
  hotspot: Rect;
  /** Кадрирование сцены для карточки предмета (в процентах сцены) */
  crop: Rect;
  /** Прямоугольник картинки предмета (отдельный слой поверх чистого фона комнаты), % сцены */
  art: Rect;
  /** Путь к картинке предмета (webp/png с прозрачностью) */
  artSrc: string;
  /** Как слой предмета смешивается с фоном */
  artBlend: ArtBlend;
}

export interface ScreenDef {
  id: string;
  title: string;
  /** Короткая подсказка, если на этом экране больше ничего не осталось */
  hint: string;
  /** Воспоминание-подпись к комнате (факт из открытых источников) */
  memory: string;
  image: string;
}

export interface ArchivePhoto {
  src: string;
  caption: string;
  sourceUrl: string;
}

/**
 * Фоновая мелодия локации: либо фрагмент реальной нейро-песни канала,
 * либо оригинальная инструментальная тема, написанная для игры.
 */
export interface MusicDef {
  id: string;
  title: string;
  credit: string;
  src: string;
  volume?: number;
}

export interface ZoneDef {
  id: ZoneId;
  number: number;
  music: MusicDef;
  title: string;
  /** Короткое название для подписи портала на рабочем месте WLG Universe */
  shortTitle: string;
  tagline: string;
  date: string;
  /** Воспоминание, которое показывается при входе в локацию */
  memory: string;
  blurb: string;
  /** Акцентный цвет локации */
  accent: string;
  /** Кликабельная «дверь» в хабе (в процентах сцены хаба) */
  portal: Rect;
  screens: ScreenDef[];
  items: ItemDef[];
  complete: {
    title: string;
    text: string;
    reward: string;
  };
  archive: ArchivePhoto[];
}

/** Пасхалки на рабочем месте WLG Universe: клик по детали показывает шутку */
export interface HubEgg {
  id: string;
  rect: Rect;
  text: string;
}

/** Строка таблицы лидеров. */
export interface LeaderboardEntry {
  /** Уникальный id забега: сервер отбрасывает дубликаты. */
  id: string;
  nickname: string;
  /** Время прохождения в миллисекундах. */
  timeMs: number;
  hints: number;
  misses: number;
  /** Сколько предметов собрано на момент финиша. */
  found: number;
  total: number;
  /** ISO-дата финиша. */
  date: string;
  /** Запись есть только в этом браузере (сервер недоступен). */
  local?: boolean;
}

export interface Progress {
  found: Record<ZoneId, string[]>;
  hints: number;
  misses: number;
  startedAt: number | null;
  finishedAt: number | null;
  introSeen: boolean;
  muted: boolean;
  /** Ник игрока для таблицы лидеров (пустая строка — ещё не введён). */
  nickname: string;
  /** Когда итог забега был отправлен (локально или на сервер), иначе null. */
  submittedAt: number | null;
}
