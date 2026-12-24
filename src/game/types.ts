export type ZoneId = 'aqua' | 'awards' | 'meetup' | 'birthday';

/** Прямоугольник в процентах от размеров сцены (0–100). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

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

/** Фоновая нейро-мелодия локации (фрагмент реального трека канала). */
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
  /** Короткое название для подписи портала в хаб-квартире */
  shortTitle: string;
  tagline: string;
  date: string;
  /** Воспоминание, которое показывается при входе в локацию */
  memory: string;
  blurb: string;
  /** Акцентный цвет локации */
  accent: string;
  /** Кликабельная «дверь» в хаб-квартире (в процентах сцены хаба) */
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

/** Пасхалки в хаб-квартире: клик по детали интерьера показывает шутку */
export interface HubEgg {
  id: string;
  rect: Rect;
  text: string;
}

export interface Progress {
  found: Record<ZoneId, string[]>;
  hints: number;
  misses: number;
  startedAt: number | null;
  finishedAt: number | null;
  introSeen: boolean;
  muted: boolean;
}
