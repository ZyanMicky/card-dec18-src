// sound.js — every sound is synthesized with WebAudio: no audio files,
// no network. A tiny plucked-string voice for cards, thumps for hits,
// chimes for heals and a little fanfare when a duelist falls.

let audioCtx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function ctx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, start, length, type = 'triangle', volume = 0.16, slideTo = null) {
  const ac = ctx();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const t = ac.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

function noiseBurst(start, length, volume = 0.12, lowpass = 900) {
  const ac = ctx();
  if (!ac || muted) return;
  const frames = Math.floor(ac.sampleRate * length);
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = ac.createBufferSource();
  source.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ac.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(ac.destination);
  source.start(ac.currentTime + start);
}

const SUIT_NOTES = { sun: 659, leaf: 523, wave: 440, moon: 392, prism: 784 };

export const sfx = {
  click() { tone(880, 0, 0.07, 'sine', 0.08); },
  draw() { noiseBurst(0, 0.09, 0.05, 2400); tone(523, 0, 0.08, 'sine', 0.05, 659); },
  playCard(suit) {
    noiseBurst(0, 0.08, 0.07, 3000);
    tone(SUIT_NOTES[suit] || 523, 0.02, 0.16, 'triangle', 0.14);
  },
  resonance(chain) {
    const base = 523 * Math.pow(1.122, Math.min(chain, 6));
    tone(base, 0, 0.14, 'triangle', 0.13);
    tone(base * 1.5, 0.06, 0.18, 'triangle', 0.13);
  },
  hit(big) {
    noiseBurst(0, 0.16, big ? 0.22 : 0.13, 700);
    tone(big ? 110 : 150, 0, 0.2, 'sine', 0.22, 55);
  },
  blocked() { tone(1180, 0, 0.1, 'square', 0.05, 900); noiseBurst(0, 0.06, 0.05, 4000); },
  shield() { tone(392, 0, 0.14, 'triangle', 0.11); tone(587, 0.07, 0.16, 'triangle', 0.11); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.07, 0.18, 'sine', 0.1)); },
  surge() { tone(440, 0, 0.16, 'sawtooth', 0.05, 880); },
  hex() { tone(311, 0, 0.22, 'triangle', 0.12, 196); },
  endTurn() { tone(659, 0, 0.09, 'sine', 0.08); tone(523, 0.08, 0.12, 'sine', 0.08); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.15)); },
  lose() { [392, 370, 349, 262].forEach((f, i) => tone(f, i * 0.16, 0.34, 'triangle', 0.13)); },
  denied() { tone(196, 0, 0.12, 'square', 0.06); },
};
