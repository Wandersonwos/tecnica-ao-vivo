import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../js/core/session.js';
import { Guide } from '../js/core/guia.js';
import { exercises } from '../js/exercises/index.js';
import { defaultLimits } from '../js/settings.js';
import { POINTS } from '../js/core/geometry.js';
import { landmarks, ASPECT, STAND } from './skeleton.js';

const OPT = { minVisibility: 0.6, lengthTolerance: 0.27, marginDeg: 5, marginSec: 0.2 };
const FPS = 20, R = Math.PI / 180;
const find = (id) => exercises.find((e) => e.id === id);
const ease = (x) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2;

/** Duas pernas independentes. pose: { trunk, near:[coxa, canela], far:[coxa, canela] }, direções com a cabeça à direita (0 = direita, 90 = cima). */
function body({ trunk, near, far }, { dir = 1, farV = null } = {}) {
  const out = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
  const go = (a, g, l) => ({ x: a.x + l * Math.cos(g * R) * dir, y: a.y - l * Math.sin(g * R) });
  const hip = { x: 0, y: 0.5 }, sh = go(hip, trunk, 0.17);
  const apart = Math.abs(near[0] - far[0]);
  for (const [side, [thigh, shank], v] of [['left', near, 0.95], ['right', far, farV ?? (apart > 15 ? 0.8 : 0.3)]]) {
    const knee = go(hip, thigh, 0.145), ankle = go(knee, shank, 0.145);
    for (const [n, p] of Object.entries({ shoulder: sh, hip, knee, ankle, ear: sh, elbow: sh, wrist: sh, heel: ankle, toe: ankle })) {
      out[POINTS[side][n]] = { x: 0.5 + p.x / ASPECT, y: p.y, visibility: ['knee', 'ankle'].includes(n) ? v : 0.95 };
    }
  }
  return out;
}
const mix = (a, b, f) => a.map((x, i) => x + (b[i] - x) * f);
function legs(id, rest, moves, { go = 1.3, back = 1.3, view = {}, alter } = {}) {
  const ex = find(id), s = new Session(ex, defaultLimits(ex), OPT), events = [], cycle = go + 0.3 + back + 0.7;
  for (let i = 0; i < (2 + moves.length * cycle) * FPS; i++) {
    const t = i / FPS, n = Math.floor((t - 2) / cycle), c = t < 2 ? 0 : (t - 2) % cycle;
    const f = c < go ? ease(c / go) : c < go + 0.3 ? 1 : 1 - ease((c - go - 0.3) / back);
    const to = { ...rest, ...(moves[n] ?? {}) };
    let lm = body({ trunk: rest.trunk + (to.trunk - rest.trunk) * f, near: mix(rest.near, to.near, f), far: mix(rest.far, to.far, f) }, view);
    if (alter) lm = alter(lm, f, n);
    events.push(...s.push(t, lm, ASPECT));
  }
  return { s, events, verdicts: s.reps.map((r) => r.verdict), last: s.reps.at(-1) };
}
const failed = (rep) => rep.checks.filter((c) => c.status === 'corrigir').map((c) => c.id);

// Cabeça à direita: "para longe da cabeça" é 180.
const SUPINE = { trunk: 0, near: [90, 180], far: [90, 180] }, FOUR = { trunk: 12, near: [-90, 180], far: [-90, 180] };
const CASES = {
  'dead-bug': { rest: SUPINE, good: [168, 172], faults: [['amplitude', [130, 135]], ['joelho', [150, 215]]] },
  'toques-ponta': { rest: SUPINE, good: [132, 222], faults: [['amplitude', [112, 202]], ['joelho', [150, 185]]] },
  'bird-dog': { rest: FOUR, good: [-180, -180], faults: [['amplitude', [-135, -140]], ['amplitude', [-205, -205]], ['joelho', [-165, -215]]] },
};
for (const [id, { rest, good, faults }] of Object.entries(CASES)) {
  // -180 e 180 são a mesma direção: no bird dog a canela parte de -180 para não dar a volta.
  const from = id === 'bird-dog' ? { ...rest, near: [-90, -180], far: [-90, -180] } : rest;
  test(`${id}: cada perna conta, dos dois lados`, () => {
    for (const dir of [1, -1]) assert.deepEqual(legs(id, from, [{ near: good }, { far: good }, { near: good }, { far: good }], { view: { dir } }).verdicts, ['boa', 'boa', 'boa', 'boa']);
  });
  test(`${id}: cada defeito é apontado, e só ele, nas duas pernas`, () => {
    for (const [check, to] of faults) for (const which of ['near', 'far']) {
      const { last } = legs(id, from, [{ [which]: to }]);
      assert.ok(last, `${check} ${which}: não contou`);
      assert.deepEqual(failed(last), [check], `${which} ${JSON.stringify(last.checks.map((c) => [c.id, c.value]))}`); assert.ok(last.cue);
    }
    assert.equal(legs(id, from, [{ near: good }], { back: 0.15 }).last.cue, 'Volte mais devagar.');
  });
  test(`${id}: perna escondida nunca é "boa"`, () => {
    for (const [which, ids] of [['near', [23, 25, 27]], ['far', [26, 28]]]) for (const i of ids) {
      const { verdicts } = legs(id, from, [{ [which]: good }], { alter: (lm, f) => { if (f > 0.6) lm[i].visibility = 0.2; return lm; } });
      assert.ok(!verdicts.includes('boa'), `${which} ${i}: ${verdicts}`);
      assert.ok(!verdicts.includes('corrigir'), `${which} ${i}: correção inventada`);
    }
  });
  test(`${id}: em pé não começa`, () => {
    const ex = find(id), s = new Session(ex, defaultLimits(ex), OPT);
    for (let i = 0; i < 60; i++) s.push(i / FPS, landmarks(STAND), ASPECT);
    assert.equal(s.state, 'calibrando');
  });
}
test('bird dog: tronco que balança é apontado', () => {
  assert.deepEqual(failed(legs('bird-dog', { ...FOUR, near: [-90, -180], far: [-90, -180] }, [{ near: [-180, -180], trunk: -10 }]).last), ['tronco']);
});

/* ---------- Desenvolvimento alternado, de frente ---------- */
const press = find('desenvolvimento-alternado');
/** Braços: [abertura do braço, direção do antebraço], 0 = para baixo, 180 = para cima. */
function front([l, r, lean = 0]) {
  const out = Array.from({ length: 33 }, () => ({ x: 0.5, y: 1.4, visibility: 0.1 }));
  const put = (i, p) => { out[i] = { x: 0.5 + (0.7 * p.x) / ASPECT, y: 0.9 - 0.7 * (0.85 - p.y), visibility: 0.95 }; };
  const top = { x: 0.35 * Math.sin(lean * R), y: 0.85 - 0.35 * Math.cos(lean * R) };
  for (const [x, [a, f], ids] of [[1, l, [11, 13, 15, 23, 7]], [-1, r, [12, 14, 16, 24, 8]]]) {
    const s = { x: top.x + x * 0.13, y: top.y + x * 0.13 * Math.sin(lean * R) };
    const e = { x: s.x + x * 0.22 * Math.sin(a * R), y: s.y + 0.22 * Math.cos(a * R) };
    put(ids[0], s); put(ids[1], e); put(ids[2], { x: e.x + x * 0.18 * Math.sin(f * R), y: e.y + 0.18 * Math.cos(f * R) });
    put(ids[3], { x: x * 0.08, y: 0.85 }); put(ids[4], { x: top.x + x * 0.05, y: top.y - 0.15 });
  }
  return out;
}
const LOW = [38, 168], UP = [165, 177];
function presses(tops, { rest = LOW, down = 1.7, alter } = {}) {
  const s = new Session(press, defaultLimits(press), OPT), cycle = 1.4 + 0.3 + down + 0.8;
  for (let i = 0; i < (2 + tops.length * cycle) * FPS; i++) {
    const t = i / FPS, n = Math.floor((t - 2) / cycle), c = t < 2 ? 0 : (t - 2) % cycle, f = c < 1.4 ? ease(c / 1.4) : c < 1.7 ? 1 : 1 - ease((c - 1.7) / down);
    const [l, r, lean = 0] = tops[n] ?? [rest, rest];
    let lm = front([mix(rest, l, f), mix(rest, r, f), lean * f]);
    if (alter) lm = alter(lm, f);
    s.push(t, lm, ASPECT);
  }
  return { verdicts: s.reps.map((r) => r.verdict), last: s.reps.at(-1) };
}
test('desenvolvimento alternado: cada braço conta uma', () => {
  assert.deepEqual(presses([[UP, LOW], [LOW, UP], [UP, LOW], [LOW, UP]]).verdicts, ['boa', 'boa', 'boa', 'boa']);
});
test('desenvolvimento alternado: aponta cada defeito, e só ele', () => {
  for (const [check, tops, opt] of [['extensao', [[[125, 178], LOW]]], ['lado', [[UP, LOW, 18]]], ['ritmo', [[LOW, UP]], { down: 0.4 }]]) {
    const { last } = presses(tops, opt);
    assert.ok(last, check); assert.deepEqual(failed(last), [check], JSON.stringify(last.checks.map((c) => [c.id, c.value])));
  }
});
test('desenvolvimento alternado: braço tapado nunca é "boa"', () => {
  for (const i of [11, 13, 15]) assert.ok(!presses([[UP, LOW]], { alter: (lm, f) => { if (f > 0.7) lm[i].visibility = 0.2; return lm; } }).verdicts.includes('boa'), String(i));
});
test('desenvolvimento alternado: mão que o modelo perde no alto não conta em dobro nem vira correção', () => {
  const alter = (lm, f) => { if (f > 0.99) lm[15].y = lm[11].y; return lm; };
  const { verdicts } = presses([[UP, LOW], [LOW, UP]], { alter });
  assert.equal(verdicts.length, 2);
  assert.ok(!verdicts.includes('corrigir'), String(verdicts));
});
test('desenvolvimento alternado: a série não acaba na metade se a máquina contar o par', () => {
  const g = new Guide([{ item: 0, machine: 'Seated Alternating Shoulder Press', reps: 2, secs: null, rest: 30 }], () => new Session(press, defaultLimits(press), OPT));
  const cycle = 4.2; let ended = null;
  for (let i = 0; i < 60 * FPS && ended === null; i++) {
    const t = i / FPS, n = Math.floor((t - 6) / cycle), c = t < 6 ? 0 : (t - 6) % cycle, f = c < 1.4 ? ease(c / 1.4) : c < 1.7 ? 1 : 1 - ease((c - 1.7) / 1.7);
    const on = n >= 0 && n < 4, a = on && n % 2 === 0 ? mix(LOW, UP, f) : LOW, b = on && n % 2 ? mix(LOW, UP, f) : LOW;
    if (g.push(t, front([a, b]), ASPECT).some((e) => e.type === 'serie')) ended = g.results[0].reps.length;
  }
  assert.equal(ended, 4);
});
