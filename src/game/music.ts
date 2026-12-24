/**
 * Фоновая музыка локаций. Треки — фрагменты реальных нейро-песен канала
 * (Suno AI) из открытых источников, см. docs/research.md и README.md.
 * Плавные переходы между локациями, зацикливание, общий mute со звуками.
 */
import type { MusicDef } from './types';

const FADE_OUT_MS = 550;
const FADE_IN_MS = 1100;
const TICK_MS = 40;

let muted = false;
let wanted: MusicDef | null = null;
let active: { def: MusicDef; audio: HTMLAudioElement; timer: number | null } | null = null;
let unlockBound = false;

function targetVolume(def: MusicDef): number {
  return def.volume ?? 0.42;
}

function fade(audio: HTMLAudioElement, to: number, ms: number, done?: () => void): number | null {
  if (typeof window === 'undefined') return null;
  const from = audio.volume;
  const steps = Math.max(1, Math.round(ms / TICK_MS));
  let i = 0;
  const id = window.setInterval(() => {
    i += 1;
    const k = Math.min(1, i / steps);
    const v = from + (to - from) * k;
    audio.volume = Math.min(1, Math.max(0, v));
    if (k >= 1) {
      window.clearInterval(id);
      done?.();
    }
  }, TICK_MS);
  return id;
}

function stopActive(): void {
  const prev = active;
  active = null;
  if (!prev) return;
  if (prev.timer !== null) window.clearInterval(prev.timer);
  const timer = fade(prev.audio, 0, FADE_OUT_MS, () => {
    prev.audio.pause();
  });
  prev.timer = timer;
  // Дожидаемся затухания и убираем ссылку, даже если active уже указывает на новый трек.
  window.setTimeout(() => {
    if (active !== prev) {
      prev.audio.pause();
      if (timer !== null) window.clearInterval(timer);
    }
  }, FADE_OUT_MS + 120);
}

function bindUnlock(): void {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  const onGesture = () => {
    window.removeEventListener('pointerdown', onGesture);
    window.removeEventListener('keydown', onGesture);
    window.removeEventListener('touchstart', onGesture);
    unlockBound = false;
    ensureActive();
  };
  window.addEventListener('pointerdown', onGesture);
  window.addEventListener('keydown', onGesture);
  window.addEventListener('touchstart', onGesture);
}

function ensureActive(): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
  if (muted || !wanted) {
    stopActive();
    return;
  }
  if (active && active.def.id === wanted.id) {
    if (active.audio.paused) {
      void active.audio.play().catch(() => bindUnlock());
    }
    return;
  }
  stopActive();
  const def = wanted;
  const audio = new Audio(def.src);
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0;
  const entry: { def: MusicDef; audio: HTMLAudioElement; timer: number | null } = { def, audio, timer: null };
  active = entry;
  const start = () => {
    if (active !== entry) return;
    if (entry.timer !== null) window.clearInterval(entry.timer);
    entry.timer = fade(audio, targetVolume(def), FADE_IN_MS, () => {
      entry.timer = null;
    });
  };
  audio
    .play()
    .then(start)
    .catch(() => {
      if (active === entry) active = null;
      bindUnlock();
    });
}

/** Включает трек (или тишину при null) с плавным переходом. */
export function playMusic(def: MusicDef | null): void {
  if (def?.id === wanted?.id) {
    if (def && active === null && !muted) ensureActive();
    return;
  }
  wanted = def;
  if (!def) {
    stopActive();
    return;
  }
  ensureActive();
}

/** Общий выключатель звука: музыка затихает и возвращается вместе с эффектами. */
export function setMusicMuted(value: boolean): void {
  if (muted === value) return;
  muted = value;
  if (muted) {
    stopActive();
  } else {
    ensureActive();
  }
}
