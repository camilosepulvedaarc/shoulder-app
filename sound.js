// Soft ticks and an optional voice. unlock() must run inside a tap, or iPhones stay silent.
import { state } from './store.js';

let ctx = null;
export function unlock() {
  try {
    // Mix with music instead of stopping it.
    if ('audioSession' in navigator) navigator.audioSession.type = 'ambient';
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume();
  } catch { ctx = null; }
}

export function beep(freq = 520, length = 0.09, level = 0.12) {
  if (!ctx || !state.settings.sound) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + length + 0.02);
}

export const hush = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); };

export function say(text) {
  if (!state.settings.sound || !state.settings.voice || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(String(text));
  u.lang = 'en-US';
  u.volume = 0.8;
  hush();
  speechSynthesis.speak(u);
}
