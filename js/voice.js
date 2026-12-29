import { settings } from './settings.js';

let voice = null;
const synth = globalThis.speechSynthesis;

function choose() {
  const all = synth?.getVoices() ?? [];
  const lang = (v) => v.lang.replace('_', '-').toLowerCase();
  const pt = all.filter((v) => lang(v).startsWith('pt'));
  // Prefere português do Brasil e voz instalada, que funciona offline.
  voice = pt.sort((a, b) => (lang(b) === 'pt-br') - (lang(a) === 'pt-br') || b.localService - a.localService)[0] ?? null;
}
choose();
synth?.addEventListener?.('voiceschanged', choose);

export const voiceStatus = () => (!synth ? 'sem-suporte' : voice ? 'ok' : 'sem-portugues');

/** Fala já, cortando a frase anterior: durante a série só interessa o mais recente. */
export function say(text, { force = false } = {}) {
  if (!synth || !text || (!settings.voice && !force)) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voice?.lang.replace('_', '-') ?? 'pt-BR';
  if (voice) u.voice = voice;
  u.rate = 1.1;
  synth.speak(u);
}
export const hush = () => synth?.cancel();

let audio = null;
export function unlockSound() {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* sem áudio */ }
}
/** Toque curto ao atingir a amplitude: chega antes de qualquer frase. */
export function ping() {
  if (!audio || !settings.voice) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.frequency.value = 880;
  g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + 0.16);
}
