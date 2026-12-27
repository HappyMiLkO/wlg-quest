import type { ZoneId } from './types';

/**
 * Звук игры: синтезатор эффектов и эмбиент-подложек на WebAudio.
 * Никаких внешних файлов для SFX/эмбиента — всё генерируется в браузере.
 * Внешние mp3 используются только для фоновой музыки (music.ts).
 */

export type SfxName =
  | 'click'
  | 'open'
  | 'found'
  | 'miss'
  | 'complete'
  | 'finale'
  | 'tab'
  | 'hint'
  | 'egg'
  | 'nickname'
  | 'submit'
  | 'zone'
  | 'error';

export type AmbienceKind = 'hum' | 'water' | 'hall' | 'waves' | 'crackle' | 'fire' | 'tape' | null;

/** Эмбиент-подложка для хаба, локации и комнаты. */
export function ambienceFor(zoneId: ZoneId | 'hub' | null, screenId?: string | null): AmbienceKind {
  if (!zoneId) return null;
  switch (zoneId) {
    case 'hub':
      return 'hum';
    case 'aqua':
      return 'water';
    case 'awards':
      return 'hall';
    case 'meetup':
      return 'waves';
    case 'birthday':
      return 'crackle';
    case 'stream':
      if (screenId === 'hall' || screenId === 'kitchen' || screenId === 'desk') return 'fire';
      if (screenId === 'bath') return 'water';
      return 'crackle';
    case 'retro':
      if (screenId === 'pc') return 'hum';
      if (screenId === 'living') return 'crackle';
      return 'tape';
    default:
      return null;
  }
}

let ctx: AudioContext | null = null;
let muted = false;
let whiteNoise: AudioBuffer | null = null;

// ----- Эмбиент -----
let wantedAmbience: AmbienceKind = null;
let ambience: { master: GainNode; sources: AudioScheduledSourceNode[]; timer: number | null } | null = null;

function rawCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function getCtx(): AudioContext | null {
  if (muted) return null;
  return rawCtx();
}

function tone(
  ac: AudioContext,
  freq: number,
  start: number,
  duration: number,
  type: OscillatorType,
  gain: number,
  slideTo?: number,
  dest: AudioNode = ac.destination,
): void {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(g).connect(dest);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function getWhite(ac: AudioContext): AudioBuffer {
  if (whiteNoise && whiteNoise.sampleRate === ac.sampleRate) return whiteNoise;
  const len = Math.floor(ac.sampleRate * 1.5);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  whiteNoise = buf;
  return buf;
}

/** Короткий шумовой «свист» с фильтром: используется в UI-событиях. */
function noiseBurst(
  ac: AudioContext,
  start: number,
  duration: number,
  gain: number,
  type: BiquadFilterType,
  f0: number,
  f1: number,
  q = 0.8,
): void {
  const src = ac.createBufferSource();
  src.buffer = getWhite(ac);
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.Q.setValueAtTime(q, start);
  filter.frequency.setValueAtTime(Math.max(30, f0), start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(30, f1), start + duration);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + Math.min(0.02, duration * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(start);
  src.stop(start + duration + 0.03);
}

export function playSfx(name: SfxName): void {
  const ac = getCtx();
  if (!ac) return;
  const t = ac.currentTime + 0.01;
  switch (name) {
    case 'click':
      tone(ac, 620, t, 0.07, 'triangle', 0.07);
      break;
    case 'open':
      tone(ac, 440, t, 0.09, 'sine', 0.07);
      tone(ac, 660, t + 0.06, 0.12, 'sine', 0.07);
      break;
    case 'tab':
      noiseBurst(ac, t, 0.09, 0.045, 'bandpass', 800, 1900, 1.1);
      tone(ac, 520, t, 0.06, 'sine', 0.05);
      break;
    case 'found':
      tone(ac, 523.25, t, 0.14, 'triangle', 0.12);
      tone(ac, 659.25, t + 0.09, 0.14, 'triangle', 0.12);
      tone(ac, 783.99, t + 0.18, 0.22, 'triangle', 0.13);
      tone(ac, 1046.5, t + 0.27, 0.3, 'sine', 0.09);
      tone(ac, 1318.5, t + 0.34, 0.34, 'sine', 0.05);
      noiseBurst(ac, t + 0.27, 0.3, 0.025, 'highpass', 3500, 6000, 0.6);
      break;
    case 'miss':
      tone(ac, 190, t, 0.16, 'sawtooth', 0.05, 110);
      break;
    case 'hint':
      tone(ac, 880, t, 0.18, 'sine', 0.08);
      tone(ac, 1174.66, t + 0.1, 0.22, 'sine', 0.075);
      tone(ac, 1760, t + 0.2, 0.28, 'triangle', 0.045);
      break;
    case 'egg':
      tone(ac, 330, t, 0.1, 'triangle', 0.08, 190);
      tone(ac, 190, t + 0.09, 0.16, 'triangle', 0.075, 300);
      tone(ac, 600, t + 0.2, 0.08, 'sine', 0.05);
      break;
    case 'nickname':
      tone(ac, 659.25, t, 0.1, 'triangle', 0.09);
      tone(ac, 880, t + 0.08, 0.1, 'triangle', 0.09);
      tone(ac, 1174.66, t + 0.16, 0.2, 'sine', 0.085);
      break;
    case 'submit':
      [587.33, 783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
        tone(ac, f, t + i * 0.075, 0.26, 'triangle', 0.085);
      });
      tone(ac, 293.66, t, 0.6, 'sine', 0.06);
      noiseBurst(ac, t + 0.3, 0.4, 0.025, 'highpass', 4000, 7000, 0.6);
      break;
    case 'zone':
      noiseBurst(ac, t, 0.38, 0.06, 'bandpass', 320, 2500, 0.9);
      tone(ac, 392, t + 0.12, 0.4, 'sine', 0.065);
      tone(ac, 587.33, t + 0.2, 0.5, 'triangle', 0.055);
      break;
    case 'error':
      tone(ac, 220, t, 0.11, 'sawtooth', 0.05);
      tone(ac, 180, t + 0.11, 0.14, 'sawtooth', 0.045);
      break;
    case 'complete':
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(ac, f, t + i * 0.11, 0.26, 'triangle', 0.12);
      });
      tone(ac, 1567.98, t + 0.56, 0.36, 'sine', 0.06);
      noiseBurst(ac, t + 0.48, 0.35, 0.028, 'highpass', 3200, 6500, 0.6);
      break;
    case 'finale':
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        tone(ac, f, t + i * 0.14, 0.4, 'triangle', 0.13);
      });
      tone(ac, 261.63, t, 1.6, 'sine', 0.08);
      tone(ac, 392, t + 0.7, 1.2, 'sine', 0.07);
      tone(ac, 1567.98, t + 0.74, 0.7, 'sine', 0.06);
      noiseBurst(ac, t + 0.62, 0.7, 0.03, 'highpass', 3000, 7500, 0.6);
      break;
  }
}

// ============================================================
//  Эмбиент: зацикленные шумовые подложки для хаба и локаций
// ============================================================

interface LoopOpts {
  brown?: boolean;
  pop?: number;
  seconds?: number;
}

/** Зацикленный буфер шума: кроссфейд на стыке прячет щелчок петли. */
function makeNoiseBuffer(ac: AudioContext, { brown = false, pop = 0, seconds = 4 }: LoopOpts): AudioBuffer {
  const sr = ac.sampleRate;
  const n = Math.floor(sr * seconds);
  const fade = Math.floor(sr * 0.25);
  const raw = new Float32Array(n + fade);
  let last = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      raw[i] = last * 3.5;
    } else {
      raw[i] = w;
    }
  }
  if (pop > 0) {
    // редкие «потрескивания»: короткий импульс с экспоненциальным затуханием
    for (let k = 0; k < pop; k += 1) {
      const at = Math.floor(Math.random() * (raw.length - sr * 0.05));
      const amp = 0.25 + Math.random() * 0.65;
      const sign = Math.random() < 0.5 ? -1 : 1;
      const len = Math.floor(sr * 0.012);
      for (let j = 0; j < len && at + j < raw.length; j += 1) {
        raw[at + j] += sign * amp * Math.exp(-j / (sr * 0.0022)) * (0.6 + 0.4 * Math.random());
      }
    }
  }
  const buf = ac.createBuffer(1, n, sr);
  const out = buf.getChannelData(0);
  for (let i = 0; i < n; i += 1) {
    if (i < fade) {
      const k = i / fade;
      out[i] = raw[i] * k + raw[n + i] * (1 - k);
    } else {
      out[i] = raw[i];
    }
  }
  return buf;
}

interface LayerSpec {
  brown?: boolean;
  pop?: number;
  seconds?: number;
  filter: BiquadFilterType;
  freq: number;
  q?: number;
  gain: number;
  /** Глубина медленной модуляции громкости слоя (доля от gain) и её частота. */
  lfo?: { depth: number; rate: number };
}

interface AmbRecipe {
  level: number;
  layers: LayerSpec[];
  lfo?: { depth: number; rate: number };
}

const RECIPES: Record<Exclude<AmbienceKind, null>, AmbRecipe> = {
  // тихий гул квартиры
  hum: {
    level: 0.075,
    layers: [
      { brown: true, filter: 'lowpass', freq: 230, q: 0.7, gain: 0.75 },
      { filter: 'bandpass', freq: 420, q: 0.6, gain: 0.16 },
    ],
    lfo: { depth: 0.12, rate: 0.07 },
  },
  // капающая вода в подтопленной квартире
  water: {
    level: 0.085,
    layers: [
      { filter: 'bandpass', freq: 1150, q: 0.7, gain: 0.55, lfo: { depth: 0.35, rate: 0.42 } },
      { brown: true, filter: 'bandpass', freq: 380, q: 0.8, gain: 0.32 },
      { filter: 'bandpass', freq: 2600, q: 2.2, gain: 0.16, lfo: { depth: 0.7, rate: 0.9 } },
    ],
  },
  // гулкая сцена с софитами
  hall: {
    level: 0.06,
    layers: [
      { brown: true, filter: 'lowpass', freq: 300, q: 0.6, gain: 0.65 },
      { filter: 'bandpass', freq: 760, q: 0.5, gain: 0.15, lfo: { depth: 0.5, rate: 0.13 } },
    ],
    lfo: { depth: 0.1, rate: 0.05 },
  },
  // «гавайский» прибой за окном
  waves: {
    level: 0.1,
    layers: [
      { filter: 'bandpass', freq: 430, q: 0.45, gain: 0.72 },
      { brown: true, filter: 'lowpass', freq: 520, q: 0.7, gain: 0.45 },
    ],
    lfo: { depth: 0.5, rate: 0.115 },
  },
  // тихий треск свечей и гирлянд
  crackle: {
    level: 0.075,
    layers: [
      { brown: true, filter: 'lowpass', freq: 360, q: 0.7, gain: 0.38 },
      { pop: 16, filter: 'highpass', freq: 1600, q: 0.7, gain: 0.62, seconds: 5 },
      { filter: 'lowpass', freq: 900, q: 0.6, gain: 0.08 },
    ],
  },
  // камин и гирлянды новогодней стримхаты
  fire: {
    level: 0.09,
    layers: [
      { brown: true, filter: 'lowpass', freq: 340, q: 0.7, gain: 0.5 },
      { pop: 30, filter: 'highpass', freq: 1400, q: 0.7, gain: 0.78, seconds: 5 },
      { filter: 'bandpass', freq: 650, q: 0.6, gain: 0.1, lfo: { depth: 0.4, rate: 0.33 } },
    ],
    lfo: { depth: 0.08, rate: 0.4 },
  },
  // шорох кассеты и винила в ретро-хате
  tape: {
    level: 0.065,
    layers: [
      { filter: 'highpass', freq: 2300, q: 0.6, gain: 0.32 },
      { brown: true, filter: 'lowpass', freq: 280, q: 0.7, gain: 0.42 },
      { pop: 7, filter: 'bandpass', freq: 2400, q: 0.8, gain: 0.34, seconds: 6 },
    ],
    lfo: { depth: 0.07, rate: 0.55 },
  },
};

function stopAmbience(fadeMs = 500): void {
  const prev = ambience;
  ambience = null;
  if (!prev) return;
  const ac = ctx;
  const now = ac ? ac.currentTime : 0;
  try {
    prev.master.gain.cancelScheduledValues(now);
    prev.master.gain.setValueAtTime(prev.master.gain.value, now);
    prev.master.gain.linearRampToValueAtTime(0, now + fadeMs / 1000);
  } catch {
    /* ignore */
  }
  if (prev.timer !== null) window.clearTimeout(prev.timer);
  prev.timer = window.setTimeout(() => {
    for (const s of prev.sources) {
      try {
        s.stop();
      } catch {
        /* уже остановлен */
      }
      try {
        s.disconnect();
      } catch {
        /* ignore */
      }
    }
    try {
      prev.master.disconnect();
    } catch {
      /* ignore */
    }
  }, fadeMs + 120);
}

function startAmbience(kind: Exclude<AmbienceKind, null>): void {
  const ac = rawCtx();
  if (!ac) return;
  const recipe = RECIPES[kind];
  const master = ac.createGain();
  master.gain.setValueAtTime(0.0001, ac.currentTime);
  master.gain.exponentialRampToValueAtTime(recipe.level, ac.currentTime + 1.6);
  master.connect(ac.destination);
  const sources: AudioScheduledSourceNode[] = [];

  for (const layer of recipe.layers) {
    const src = ac.createBufferSource();
    src.buffer = makeNoiseBuffer(ac, { brown: layer.brown, pop: layer.pop, seconds: layer.seconds });
    src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = layer.filter;
    filter.frequency.value = layer.freq;
    filter.Q.value = layer.q ?? 0.7;
    const g = ac.createGain();
    g.gain.value = layer.gain;
    src.connect(filter).connect(g).connect(master);
    if (layer.lfo) {
      const lfo = ac.createOscillator();
      const depth = ac.createGain();
      lfo.frequency.value = layer.lfo.rate;
      depth.gain.value = layer.gain * layer.lfo.depth;
      lfo.connect(depth).connect(g.gain);
      lfo.start();
      sources.push(lfo);
    }
    src.start();
    sources.push(src);
  }
  if (recipe.lfo) {
    const lfo = ac.createOscillator();
    const depth = ac.createGain();
    lfo.frequency.value = recipe.lfo.rate;
    depth.gain.value = recipe.level * recipe.lfo.depth;
    lfo.connect(depth).connect(master.gain);
    lfo.start();
    sources.push(lfo);
  }
  ambience = { master, sources, timer: null };
}

/** Включает эмбиент локации (или выключает при null) с плавным кроссфейдом. */
export function setAmbience(kind: AmbienceKind): void {
  if (kind === wantedAmbience) return;
  wantedAmbience = kind;
  stopAmbience(450);
  if (!muted && kind) startAmbience(kind);
}

/** Общий выключатель: глушит и эффекты, и эмбиент (музыка управляется в music.ts). */
export function setMuted(value: boolean): void {
  if (muted === value) return;
  muted = value;
  if (muted) {
    stopAmbience(120);
  } else if (wantedAmbience) {
    startAmbience(wantedAmbience);
  }
}
