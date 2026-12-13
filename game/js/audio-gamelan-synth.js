// Synthesised gamelan-flavoured audio: bronze plucks, gongs, whooshes.
// No audio files — everything is WebAudio oscillators and filtered noise.
let ctx = null, muted = false;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16]; // pelog-ish pentatonic ladder

export function unlockAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(dur, gain = 0.08, freq = 1200) {
  if (!ctx || muted) return;
  const t = ctx.currentTime, len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination); src.start(t);
}
const note = step => 220 * Math.pow(2, SCALE[step % SCALE.length] / 12 + Math.floor(step / SCALE.length));

export function playSound(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'select': tone(note(4), 0.12, 'triangle', 0.06); break;
    case 'move': noise(0.12, 0.03, 700); tone(note(2), 0.1, 'sine', 0.04); break;
    case 'whoosh': noise(0.22, 0.09, 1800); break;
    case 'hit': noise(0.1, 0.12, 500); tone(140, 0.16, 'square', 0.05, 70); break;
    case 'gong': tone(98, 1.1, 'sine', 0.16); tone(147, 0.9, 'sine', 0.08); tone(196, 0.7, 'triangle', 0.05); break;
    case 'bell': tone(note(7), 0.5, 'sine', 0.1); tone(note(7) * 2.76, 0.3, 'sine', 0.03); break;
    case 'pluck': tone(note(5), 0.35, 'triangle', 0.09); break;
    case 'heal': tone(note(3), 0.3, 'sine', 0.08); setTimeout(() => tone(note(5), 0.4, 'sine', 0.08), 110); break;
    case 'dissolve': noise(0.45, 0.07, 2400); tone(660, 0.4, 'sine', 0.05, 180); break;
    case 'fall': tone(220, 0.6, 'triangle', 0.1, 55); break;
    case 'turn': tone(note(1), 0.25, 'triangle', 0.07); break;
    case 'victory': [0, 2, 4, 7].forEach((s, i) => setTimeout(() => tone(note(s), 0.6, 'triangle', 0.1), i * 160)); break;
    case 'defeat': [4, 2, 1, 0].forEach((s, i) => setTimeout(() => tone(note(s), 0.7, 'sine', 0.1), i * 220)); break;
  }
}
