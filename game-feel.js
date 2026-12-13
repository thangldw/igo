// Tactile feedback for play: a synthesised stone click, a clatter for captures, short haptics,
// and the timing data board-draw uses to animate the newest stone and the captured ones.
import { readItem, writeItem } from './lesson-storage.js';

const KEY = 'igo-sound-v1';
/** @type {AudioContext | null} */
let audio = null;

export const feel = {
  /** Time of the last placement, the placed point, and captured points with their colour. */
  at: 0,
  point: -1,
  /** @type {{ point: number, color: number }[]} */
  captured: [],
};

export function soundOn() {
  return readItem(KEY) !== 'off';
}
/** @param {boolean} on */
export function setSound(on) {
  writeItem(KEY, on ? 'on' : 'off');
}

/** One wooden "tock": a filtered noise burst over a short low thump. @param {AudioContext} ctx @param {number} when @param {number} gain */
function tock(ctx, when, gain) {
  const len = Math.floor(ctx.sampleRate * 0.05),
    buffer = ctx.createBuffer(1, len, ctx.sampleRate),
    data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const noise = ctx.createBufferSource(),
    band = ctx.createBiquadFilter(),
    g = ctx.createGain();
  noise.buffer = buffer;
  band.type = 'bandpass';
  band.frequency.value = 1900;
  band.Q.value = 1.4;
  g.gain.value = gain;
  noise.connect(band).connect(g).connect(ctx.destination);
  noise.start(when);
  const osc = ctx.createOscillator(),
    og = ctx.createGain();
  osc.frequency.setValueAtTime(180, when);
  osc.frequency.exponentialRampToValueAtTime(70, when + 0.08);
  og.gain.setValueAtTime(gain * 0.5, when);
  og.gain.exponentialRampToValueAtTime(0.001, when + 0.1);
  osc.connect(og).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + 0.12);
}

/** @param {'stone' | 'capture' | 'end'} kind @param {number} [count] */
export function play(kind, count = 1) {
  if (!soundOn()) return;
  if (kind === 'stone') navigator.vibrate?.(8);
  else if (kind === 'capture') navigator.vibrate?.([12, 40, 18]);
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime + 0.01;
    if (kind === 'end') {
      for (const [k, f] of [523.25, 659.25, 783.99].entries()) {
        const o = audio.createOscillator(),
          g = audio.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + k * 0.12);
        g.gain.exponentialRampToValueAtTime(0.12, t + k * 0.12 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + k * 0.12 + 0.6);
        o.connect(g).connect(audio.destination);
        o.start(t + k * 0.12);
        o.stop(t + k * 0.12 + 0.7);
      }
      return;
    }
    tock(audio, t, 0.9);
    if (kind === 'capture')
      for (let k = 0; k < Math.min(count, 6); k++) tock(audio, t + 0.09 + k * 0.045, 0.35);
  } catch {
    // Audio is optional; some browsers block it until a user gesture.
  }
}
