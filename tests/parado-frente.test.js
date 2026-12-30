import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../js/core/session.js';
import { Guide } from '../js/core/guia.js';
import { framingHint } from '../js/core/framing.js';
import { exercises } from '../js/exercises/index.js';
import { defaultLimits } from '../js/settings.js';
import { fmt } from '../js/format.js';
import { landmarks, ASPECT, STAND } from './skeleton.js';

const OPT = { minVisibility: 0.6, lengthTolerance: 0.27, marginDeg: 5, marginSec: 0.2 };
const find = (id) => exercises.find((e) => e.id === id);
const FPS = 20;

/* ---------- Prancha ---------- */
const plank = find('prancha');
const GOOD = { knee: 0, tibia: 80, trunk: 80, arm: 80, elbow: 90 }, SAG = { knee: 0, tibia: 87, trunk: 67, arm: 67, elbow: 90 }, PIKE = { knee: 0, tibia: 68, trunk: 98, arm: 98, elbow: 90 };
const LYING = { scale: 1 / 3.6 };
/** partes: [pose, segundos, alteração]. O corpo é centrado, porque deitado ele ocupa a largura toda. */
function hold(parts, { dir = 1, noise = 0 } = {}) {
  const s = new Session(plank, defaultLimits(plank), OPT), events = [];
  let n = 0;
  for (const [pose, secs, alter] of parts) for (let i = 0; i < secs * FPS; i++, n++) {
    let lm = pose && landmarks(pose, { ...LYING, dir, noise }).map((p) => ({ ...p, x: p.x - 0.3 * dir, y: p.y - 0.2 }));
    if (alter) lm = alter(lm);
    events.push(...s.push(n / FPS, lm, ASPECT));
  }
  return { s, events, said: events.filter((e) => e.type === 'postura').map((e) => e.cue ?? 'boa') };
}
test('prancha: boa postura, dos dois lados, sem nenhuma correção', () => {
  for (const dir of [1, -1]) {
    const { s, said, events } = hold([[GOOD, 12]], { dir, noise: 0.002 });
    assert.equal(events[0].type, 'pronto'); assert.deepEqual(said, []);
    assert.ok(s.hold.good > 10.5 && s.hold.fix === 0 && s.hold.cue === null, JSON.stringify(s.hold));
  }
});
test('prancha: aponta cada defeito, repete se não mudar e avisa quando corrige', () => {
  assert.deepEqual(hold([[GOOD, 3], [SAG, 5], [GOOD, 4]]).said, ['Suba o quadril.', 'boa']);
  assert.deepEqual(hold([[GOOD, 3], [PIKE, 11]]).said, ['Abaixe o quadril.', 'Abaixe o quadril.']);
  assert.deepEqual(hold([[GOOD, 3], [{ ...GOOD, arm: 115 }, 5]]).said, ['Cotovelos embaixo dos ombros.']);
  const { hold: h } = hold([[GOOD, 4], [SAG, 6]]).s;
  assert.equal(h.cue, 'Suba o quadril.'); assert.ok(h.fix > 5 && h.good > 2.5 && h.good < 4.5);
});
test('prancha: tremida curta não vira correção; levantar pede para voltar', () => {
  assert.deepEqual(hold([[GOOD, 3], [SAG, 1], [GOOD, 3]]).said, []);
  const up = hold([[GOOD, 3], [{ ...GOOD, trunk: 20, arm: 20 }, 2.5]]);
  assert.ok(!up.said.includes('boa')); assert.ok(up.s.hold.good < 3.5);
});
test('prancha: o que não foi visto não conta como bom', () => {
  for (const i of [11, 13, 23, 25]) {
    const { s } = hold([[GOOD, 3], [GOOD, 5, (lm) => { lm[i].visibility = 0.1; return lm; }]]);
    assert.ok(s.hold.good < 3, String(i));
  }
  assert.ok(hold([[GOOD, 3], [null, 5]]).s.hold.good < 3);
  assert.ok(hold([[STAND, 5]]).s.hold.good === 0);
});
test('prancha: quadros perdidos aqui e ali não atrasam o começo', () => {
  let n = 0;
  const { events } = hold([[GOOD, 3, (lm) => (n++ % 5 === 4 ? null : lm)]]);
  assert.equal(events[0].type, 'pronto');
});
test('prancha no treino guiado: o tempo começa na posição e o resultado traz os segundos', () => {
  const g = new Guide([{ item: 0, machine: 'Bodyweight Plank', secs: 10, reps: null, rest: 5 }], () => new Session(plank, defaultLimits(plank), OPT));
  const events = [];
  for (let i = 0; i < 20 * FPS && g.phase !== 'fim'; i++) {
    const lm = landmarks(i / FPS < 6 ? STAND : GOOD, LYING).map((p) => ({ ...p, x: p.x - (i / FPS < 6 ? 0 : 0.3), y: p.y - 0.2 }));
    events.push(...g.push(i / FPS, lm, ASPECT));
  }
  assert.equal(g.phase, 'fim'); assert.ok(events.some((e) => e.type === 'valendo'));
  assert.ok(g.results[0].hold.good > 9 && g.results[0].hold.good < 10.5, JSON.stringify(g.results[0].hold));
});

/* ---------- Elevação lateral, de frente ---------- */
const lateral = find('elevacao-lateral');
const R = Math.PI / 180;
/** Pessoa de frente. `cut`: perna, pé e mão sem visibilidade e fora da imagem. back: de costas. */
function front([l, r, lean = 0], { back = false, width = 0.17, cut = true, forward = 0 } = {}) {
  const out = Array.from({ length: 33 }, () => ({ x: 0.5, y: 1.4, visibility: cut ? 0.1 : 0.9 }));
  const put = (i, x, y) => { out[i] = { x: 0.5 + (0.75 * x) / ASPECT, y: 0.85 - 0.75 * (0.85 - y), visibility: 0.95 }; };
  const hip = 0.85, len = 0.4, top = { x: len * Math.sin(lean * R), y: hip - len * Math.cos(lean * R) };
  for (const [side, a, ids] of [[1, l, [11, 13, 23]], [-1, r, [12, 14, 24]]]) {
    const x = side * (back ? -1 : 1), s = { x: top.x + x * width * Math.cos(lean * R), y: top.y + x * width * Math.sin(lean * R) };
    const arm = 0.18 * Math.cos(forward * R), t = a - x * lean;
    put(ids[0], s.x, s.y); put(ids[1], s.x + x * arm * Math.sin(t * R), s.y + arm * Math.cos(t * R)); put(ids[2], x * width * 0.6, hip);
  }
  return out;
}
function raise(top, { n = 3, up = 1.3, down = 1.6, view = {}, alter, start = [8, 8, 0] } = {}) {
  const s = new Session(lateral, defaultLimits(lateral), OPT), events = [];
  const ease = (x) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2;
  const cycle = up + 0.3 + down + 0.8;
  for (let i = 0; i < (2 + n * cycle) * FPS; i++) {
    const t = i / FPS, c = t < 2 ? 0 : (t - 2) % cycle, f = c < up ? ease(c / up) : c < up + 0.3 ? 1 : 1 - ease((c - up - 0.3) / down);
    let lm = front(start.map((a, k) => a + ((top[k] ?? 0) - a) * f), view);
    if (alter) lm = alter(lm, f);
    events.push(...s.push(t, lm, ASPECT));
  }
  return { s, events, verdicts: s.reps.map((r) => r.verdict), last: s.reps.at(-1) };
}
const failed = (rep) => rep.checks.filter((c) => c.status === 'corrigir').map((c) => c.id);
test('elevação lateral: boa, de frente e de costas, sem pés nem mãos na imagem', () => {
  for (const back of [false, true]) assert.deepEqual(raise([88, 88], { view: { back } }).verdicts, ['boa', 'boa', 'boa']);
});
test('elevação lateral: cada defeito é apontado, e só ele', () => {
  for (const [id, top, opt] of [['amplitude', [48, 48]], ['amplitude', [125, 125]], ['iguais', [95, 68]], ['lado', [88, 88, 16]], ['ritmo', [88, 88], { down: 0.4 }]]) {
    const { last } = raise(top, opt);
    assert.ok(last, id); assert.deepEqual(failed(last), [id], JSON.stringify(last.checks.map((c) => [c.id, c.value]))); assert.ok(last.cue);
  }
});
test('elevação lateral: de lado, braço tapado ou para a frente nunca é "boa"', () => {
  assert.equal(raise([88, 88], { view: { width: 0.04 } }).s.reps.length, 0);
  for (const i of [11, 12, 13, 14, 23, 24]) assert.ok(!raise([88, 88], { alter: (lm, f) => { if (f > 0.8) lm[i].visibility = 0.2; return lm; } }).verdicts.includes('boa'), String(i));
  assert.ok(!raise([88, 88], { alter: (lm, f) => (f > 0.5 ? front([88, 88], { forward: 60 }) : lm) }).verdicts.includes('boa'));
});
test('enquadramento: de frente não exige pés, de lado exige', () => {
  const lm = front([8, 8]);
  assert.equal(framingHint(lm, ASPECT, true), null);
  assert.equal(framingHint(lm, ASPECT).id, 'baixo');
  for (const i of [23, 24]) lm[i] = { ...lm[i], y: 1.05 };
  assert.equal(framingHint(lm, ASPECT, true).id, 'quadril');
});
test('porcentagem: limites já vêm em %, visibilidade vem em fração', () => {
  assert.equal(fmt(45, '%'), '45%'); assert.equal(fmt(-15.3, '%'), '-15%'); assert.equal(fmt(0.6, 'fração'), '60%');
});
