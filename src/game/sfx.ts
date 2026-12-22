/** Крошечный синтезатор звуков на WebAudio: без внешних файлов, работает офлайн. */

type SfxName = 'click' | 'found' | 'miss' | 'complete' | 'finale' | 'open';

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(value: boolean): void {
  muted = value;
}

function getCtx(): AudioContext | null {
  if (muted) return null;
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

function tone(
  ac: AudioContext,
  freq: number,
  start: number,
  duration: number,
  type: OscillatorType,
  gain: number,
  slideTo?: number,
): void {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(g).connect(ac.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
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
    case 'found':
      tone(ac, 523.25, t, 0.14, 'triangle', 0.12);
      tone(ac, 659.25, t + 0.09, 0.14, 'triangle', 0.12);
      tone(ac, 783.99, t + 0.18, 0.22, 'triangle', 0.13);
      tone(ac, 1046.5, t + 0.27, 0.3, 'sine', 0.09);
      break;
    case 'miss':
      tone(ac, 190, t, 0.16, 'sawtooth', 0.05, 110);
      break;
    case 'complete':
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone(ac, f, t + i * 0.11, 0.24, 'triangle', 0.12);
      });
      break;
    case 'finale':
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        tone(ac, f, t + i * 0.14, 0.4, 'triangle', 0.13);
      });
      tone(ac, 261.63, t, 1.6, 'sine', 0.08);
      tone(ac, 392, t + 0.7, 1.2, 'sine', 0.07);
      break;
  }
}
