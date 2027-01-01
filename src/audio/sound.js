// Sounds are synthesised at start-up into WAV data URIs and played with Howler,
// so there are no audio files to download.
import { Howl, Howler } from 'howler';

const RATE = 22050;

function wav(seconds, sample) {
  const n = Math.floor(RATE * seconds);
  const view = new DataView(new ArrayBuffer(44 + n * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + n * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const fade = 1 - i / n;
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample(t) * fade)) * 32767, true);
  }
  let binary = '';
  new Uint8Array(view.buffer).forEach((b) => (binary += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(binary)}`;
}

const tone = (f) => (t) => Math.sin(2 * Math.PI * f(t) * t);

export function createSound() {
  const make = (seconds, sample, volume) => new Howl({ src: [wav(seconds, sample)], format: ['wav'], volume });
  const sounds = {
    shot: make(0.06, () => Math.random() * 2 - 1, 0.08),
    kill: make(0.12, tone((t) => 240 - t * 900), 0.25),
    good: make(0.25, tone((t) => 520 + t * 1400), 0.4),
    bad: make(0.3, tone((t) => 260 - t * 400), 0.5),
    hit: make(0.1, tone(() => 110), 0.4),
    boss: make(0.8, tone((t) => 90 - t * 30), 0.6),
    over: make(0.9, tone((t) => 330 - t * 220), 0.5),
  };
  const last = {};

  return {
    // `gap` stops one sound from stacking hundreds of times in a big fight.
    play(name, gap = 60) {
      const now = performance.now();
      if (now - (last[name] ?? 0) < gap) return;
      last[name] = now;
      sounds[name].play();
    },
    mute(value) {
      Howler.mute(value);
    },
  };
}
