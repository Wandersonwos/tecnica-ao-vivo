import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../js/core/session.js';
import { exercises } from '../js/exercises/index.js';
import { defaultLimits } from '../js/settings.js';
import { POINTS } from '../js/core/geometry.js';
import { landmarks, ASPECT, STAND, series } from './skeleton.js';

const OPT = { minVisibility: 0.6, lengthTolerance: 0.27, marginDeg: 5, marginSec: 0.2 };
const FPS = 20, R = Math.PI / 180;
const find = (id) => exercises.find((e) => e.id === id);
const ease = (x) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2;
const mixAll = (a, b, f) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + ((b[k] ?? a[k]) - a[k]) * f]));
const failed = (rep) => rep.checks.filter((c) => c.status === 'corrigir').map((c) => c.id);
const blank = () => Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));

/** Vai da pose de repouso a cada destino e volta. */
function run(id, body, rest, moves, { go = 1.3, back = 1.3, view = {}, alter } = {}) {
  const ex = find(id), s = new Session(ex, defaultLimits(ex), OPT), cycle = go + 0.3 + back + 0.7;
  for (let i = 0; i < (2 + moves.length * cycle) * FPS; i++) {
    const t = i / FPS, n = Math.floor((t - 2) / cycle), c = t < 2 ? 0 : (t - 2) % cycle;
    const f = c < go ? ease(c / go) : c < go + 0.3 ? 1 : 1 - ease((c - go - 0.3) / back);
    let lm = body(mixAll(rest, moves[n] ?? {}, f), view);
    if (alter) lm = alter(lm, f);
    s.push(t, lm, ASPECT);
  }
  return { s, verdicts: s.reps.map((r) => r.verdict), last: s.reps.at(-1) };
}
const only = (id, body, rest, to, check, opt) => {
  const { last } = run(id, body, rest, [to], opt);
  assert.ok(last, `${check}: não contou`);
  assert.deepEqual(failed(last), [check], JSON.stringify(last.checks.map((c) => [c.id, c.value]))); assert.ok(last.cue);
};

/* ---------- Deitado de lado, de frente para a câmera ---------- */
/** Direções na imagem, com os pés à direita: 0 = direita, 90 = cima. shoulders/hips: meia largura. up = qual lado do corpo está em cima. */
function lying({ tilt = 0, thigh, shank, low = 0, lowShank = low, thighLen = 0.145, elbow = 180 }, { dir = 1, up = 'left' } = {}) {
  const out = blank(), hip = { x: 0, y: 0.6 };
  const go = (a, g, l) => ({ x: a.x + l * Math.cos(g * R), y: a.y - l * Math.sin(g * R) });
  const sh = go(hip, 180 - tilt, 0.18), n = 90 - tilt;
  for (const [side, k, th, sk] of [[up, 1, thigh, shank], [up === 'left' ? 'right' : 'left', -1, low, lowShank]]) {
    const S = go(sh, n, 0.06 * k), H = go(hip, n, 0.035 * k), K = go(H, th, thighLen), A = go(K, sk, 0.145), E = k > 0 ? go(S, 0, 0.1) : go(S, elbow, 0.1);
    for (const [name, p] of Object.entries({ shoulder: S, hip: H, knee: K, ankle: A, elbow: E, wrist: E, ear: S, heel: A, toe: A })) out[POINTS[side][name]] = { x: 0.5 + (p.x * dir) / ASPECT, y: p.y, visibility: 0.95 };
  }
  return out;
}
const LEG = { tilt: 0, thigh: 2, shank: 2, low: 0, lowShank: 0 };
const SHELL = { tilt: 0, thigh: 0, shank: 170, low: 0, lowShank: 180, thighLen: 0.105 };
const SHELL_UP = { thigh: 45, shank: 200, thighLen: 0.14 };
const views = [1, -1].flatMap((dir) => ['left', 'right'].map((up) => ({ dir, up })));

for (const [id, rest, good, faults, points] of [
  ['perna-de-lado', LEG, { thigh: 38, shank: 38 }, [['amplitude', { thigh: 17, shank: 17 }], ['joelho', { thigh: 50, shank: 5 }], ['tronco', { thigh: 45, shank: 45, tilt: 20 }]], [11, 12, 23, 24, 25, 27]],
  ['concha', SHELL, SHELL_UP, [['amplitude', { thigh: 14, thighLen: 0.12 }], ['tronco', { ...SHELL_UP, tilt: 20 }]], [11, 12, 23, 24, 25, 26]],
]) {
  test(`${id}: boa execução, dos dois lados, de frente e de costas`, () => {
    for (const view of views) assert.deepEqual(run(id, lying, rest, [good, good, good], { view }).verdicts, ['boa', 'boa', 'boa'], JSON.stringify(view));
  });
  test(`${id}: cada defeito é apontado, e só ele`, () => {
    for (const [check, to] of faults) only(id, lying, rest, to, check);
    only(id, lying, rest, good, 'ritmo', { back: 0.15 });
  });
  test(`${id}: ponto tapado nunca é "boa"`, () => {
    for (const i of points) assert.ok(!run(id, lying, rest, [good], { alter: (lm, f) => { if (f > 0.6) lm[i].visibility = 0.2; return lm; } }).verdicts.includes('boa'), String(i));
  });
  test(`${id}: em pé ou de perfil não começa`, () => {
    for (const body of [() => landmarks(STAND), (p) => { const lm = lying(p); for (const n of ['shoulder', 'hip']) lm[POINTS.right[n]].y = lm[POINTS.left[n]].y; return lm; }]) {
      assert.equal(run(id, body, rest, []).s.state, 'calibrando');
    }
  });
}
test('perna de lado: a perna de baixo pode estar dobrada ou escondida', () => {
  const alter = (lm) => { lm[26].visibility = lm[28].visibility = 0.1; return lm; };
  assert.deepEqual(run('perna-de-lado', lying, { ...LEG, low: 30, lowShank: 160 }, [{ thigh: 38, shank: 38 }], { alter }).verdicts, ['boa']);
});

/* ---------- Prancha lateral ---------- */
const PLANK = { tilt: 24, thigh: -24, shank: 180, low: -24, lowShank: 180, elbow: 270 };
const DROP = { ...PLANK, tilt: 38, thigh: -8, low: -8 }, HIGH = { ...PLANK, tilt: 10, thigh: -38, low: -38 };
function plank(parts, view) {
  const ex = find('prancha-lateral'), s = new Session(ex, defaultLimits(ex), OPT), events = [];
  let n = 0;
  for (const [pose, secs, alter] of parts) for (let i = 0; i < secs * FPS; i++, n++) {
    const lm = lying(pose, view);
    events.push(...s.push(n / FPS, alter ? alter(lm) : lm, ASPECT));
  }
  return { s, said: events.filter((e) => e.type === 'postura').map((e) => e.cue ?? 'boa') };
}
test('prancha lateral: boa postura sem correção, dos dois lados', () => {
  for (const view of views) { const { s, said } = plank([[PLANK, 8]], view); assert.deepEqual(said, []); assert.ok(s.hold.good > 6.5); }
});
test('prancha lateral: aponta cada defeito e avisa quando corrige', () => {
  assert.deepEqual(plank([[PLANK, 3], [DROP, 4], [PLANK, 3]]).said, ['Suba o quadril.', 'boa']);
  assert.deepEqual(plank([[PLANK, 3], [HIGH, 4]]).said, ['Abaixe o quadril.']);
  assert.deepEqual(plank([[PLANK, 3], [{ ...PLANK, elbow: 235 }, 4]]).said, ['Cotovelo embaixo do ombro.']);
});
test('prancha lateral: deitar ou tapar não conta como bom', () => {
  assert.ok(plank([[PLANK, 3], [{ ...PLANK, tilt: 0, thigh: 0, low: 0, elbow: 180 }, 4]]).s.hold.good < 3.2);
  for (const i of [11, 12, 14, 23, 24, 25, 26]) assert.ok(plank([[PLANK, 3], [PLANK, 4, (lm) => { lm[i].visibility = 0.1; return lm; }]]).s.hold.good < 3, String(i));
});

/* ---------- Ponte com extensão de perna ---------- */
function bridge({ trunk, nt, ns, ft, fs }, { dir = 1 } = {}) {
  const out = blank(), go = (a, g, l) => ({ x: a.x + l * Math.cos(g * R) * dir, y: a.y - l * Math.sin(g * R) });
  const hip = { x: 0, y: 0.6 }, sh = go(hip, 180 + trunk, 0.17);
  for (const [side, t, s, v] of [['left', nt, ns, 0.95], ['right', ft, fs, Math.abs(ns - fs) > 25 ? 0.75 : 0.35]]) {
    const knee = go(hip, t, 0.145), ankle = go(knee, s, 0.145);
    for (const [n, p] of Object.entries({ shoulder: sh, hip, knee, ankle, ear: sh, elbow: sh, wrist: sh, heel: ankle, toe: ankle })) out[POINTS[side][n]] = { x: 0.5 + p.x / ASPECT, y: p.y, visibility: ['knee', 'ankle'].includes(n) ? v : 0.95 };
  }
  return out;
}
const UP = { trunk: 25, nt: 25, ns: -90, ft: 25, fs: -90 }, DOWN = { trunk: 0, nt: 50, ns: -65, ft: 50, fs: -65 };
test('ponte com perna: conta cada perna, com o quadril sempre no alto ou subindo a cada vez', () => {
  for (const dir of [1, -1]) {
    assert.deepEqual(run('ponte-perna', bridge, UP, [{ ns: 25 }, { fs: 25 }, { ns: 25 }], { view: { dir } }).verdicts, ['boa', 'boa', 'boa']);
    assert.deepEqual(run('ponte-perna', bridge, DOWN, [{ ...UP, ns: 25 }, { ...UP, fs: 25 }], { view: { dir } }).verdicts, ['boa', 'boa']);
  }
});
test('ponte com perna: aponta cada defeito, e só ele', () => {
  for (const leg of ['ns', 'fs']) {
    only('ponte-perna', bridge, UP, { trunk: 10, nt: 40, ft: 40, [leg]: 40 }, 'quadril');
    only('ponte-perna', bridge, UP, { [leg]: -30 }, 'joelho');
    only('ponte-perna', bridge, UP, { [leg]: 25 }, 'ritmo', { back: 0.15 });
  }
});
test('ponte com perna: subir e descer o quadril não conta, e perna tapada nunca é "boa"', () => {
  assert.equal(run('ponte-perna', bridge, DOWN, [UP, UP]).verdicts.length, 0);
  for (const [leg, ids] of [['ns', [11, 23, 25, 27]], ['fs', [26, 28]]]) for (const i of ids) {
    assert.ok(!run('ponte-perna', bridge, UP, [{ [leg]: 25 }], { alter: (lm, f) => { if (f > 0.5) lm[i].visibility = 0.2; return lm; } }).verdicts.includes('boa'), `${leg} ${i}`);
  }
});

/* ---------- Abdominal sentado ---------- */
const SIT = { knee: 90, tibia: 0, trunk: 4, arm: 115, elbow: 120 };
const crunch = (end, opt = {}) => {
  const ex = find('abdominal-sentado'), s = new Session(ex, defaultLimits(ex), OPT);
  for (const { t, lm } of series({ ...SIT, ...end }, { stand: SIT, top: SIT, down: 1.3, up: 1.6, ...opt })) s.push(t, lm, ASPECT);
  return { s, verdicts: s.reps.map((r) => r.verdict), last: s.reps.at(-1) };
};
test('abdominal sentado: boa execução dos dois lados, defeitos e ponto tapado', () => {
  for (const dir of [1, -1]) assert.deepEqual(crunch({ trunk: 45 }, { view: { dir, noise: 0.002 } }).verdicts, ['boa', 'boa', 'boa']);
  assert.deepEqual(failed(crunch({ trunk: 24 }).last), ['amplitude']);
  assert.deepEqual(failed(crunch({ trunk: 45 }, { up: 0.4 }).last), ['ritmo']);
  for (const i of [11, 23, 25]) assert.ok(!crunch({ trunk: 45 }, { alter: (lm) => { lm[i].visibility = 0.1; return lm; } }).verdicts.includes('boa'), String(i));
});
