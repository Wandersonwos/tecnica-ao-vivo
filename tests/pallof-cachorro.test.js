import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../js/core/session.js';
import { exercises } from '../js/exercises/index.js';
import { defaultLimits } from '../js/settings.js';
import { landmarks, series, ASPECT, STAND } from './skeleton.js';

const OPT = { minVisibility: 0.6, lengthTolerance: 0.27, marginDeg: 5, marginSec: 0.2 };
const FPS = 20;
const session = (id) => { const ex = exercises.find((e) => e.id === id); return new Session(ex, defaultLimits(ex), OPT); };
const failed = (rep) => rep.checks.filter((c) => c.status === 'corrigir').map((c) => c.id);

const CHEST = { ...STAND, arm: 12, elbow: 138 }, OUT = { ...STAND, arm: 82, elbow: 6 };
function press(end = {}, { top = CHEST, ...opt } = {}) {
  const s = session('pallof');
  for (const { t, lm } of series({ ...OUT, ...end }, { stand: CHEST, top, down: 1.2, up: 1.5, ...opt })) s.push(t, lm, ASPECT);
  return { s, verdicts: s.reps.map((r) => r.verdict), last: s.reps.at(-1), second: s.reps[1] };
}
test('pallof: boa execução, dos dois lados', () => {
  for (const dir of [1, -1]) assert.deepEqual(press({}, { view: { dir, noise: 0.002 } }).verdicts, ['boa', 'boa', 'boa']);
});
test('pallof: cada defeito é apontado, e só ele', () => {
  assert.deepEqual(failed(press({ trunk: -16 }).last), ['tronco']);
  assert.deepEqual(failed(press({ arm: 62, elbow: 50 }).last), ['extensao']);
  assert.deepEqual(failed(press({}, { up: 0.4 }).last), ['ritmo']);
  assert.deepEqual(failed(press({}, { top: { ...CHEST, arm: 25, elbow: 100 } }).second), ['recuo']);
});
test('pallof: ponto tapado nunca é "boa"', () => {
  for (const i of [11, 13, 15, 23, 25]) assert.ok(!press({}, { alter: (lm) => { lm[i].visibility = 0.1; return lm; } }).verdicts.includes('boa'), String(i));
});

const DOG = { knee: 0, tibia: 37, trunk: 131, arm: 180, elbow: 0 }, FLAT = { knee: 0, tibia: 57, trunk: 98, arm: 170, elbow: 0 };
function dog(parts, { dir = 1 } = {}) {
  const s = session('cachorro'), said = [];
  let n = 0;
  for (const [pose, secs, alter] of parts) for (let i = 0; i < secs * FPS; i++, n++) {
    let lm = landmarks(typeof pose === 'function' ? pose(i / FPS) : pose, { dir, scale: 1 / 3.6 }).map((p) => ({ ...p, x: p.x - 0.2 * dir, y: p.y - 0.2 }));
    if (alter) lm = alter(lm);
    said.push(...s.push(n / FPS, lm, ASPECT).filter((e) => e.type === 'postura').map((e) => e.cue ?? 'boa'));
  }
  return { s, said };
}
test('cachorro: boa postura sem correção, dos dois lados, mesmo alternando os calcanhares', () => {
  const pedal = (t) => { const k = 20 + 20 * Math.sin((2 * Math.PI * t) / 2); return { ...DOG, knee: k, tibia: 37 + k / 2, heel: k / 2 }; };
  for (const dir of [1, -1]) {
    const { s, said } = dog([[DOG, 2], [pedal, 10]], { dir });
    assert.deepEqual(said, []); assert.ok(s.hold.good > 10, JSON.stringify(s.hold));
  }
});
test('cachorro: aponta cada defeito e avisa quando corrige', () => {
  assert.deepEqual(dog([[DOG, 3], [FLAT, 4], [DOG, 3]]).said, ['Suba mais o quadril.', 'boa']);
  assert.deepEqual(dog([[DOG, 3], [{ ...DOG, elbow: -50 }, 4]]).said, ['Estique os braços.']);
  assert.deepEqual(dog([[DOG, 3], [{ ...DOG, arm: 135 }, 4]]).said, ['Empurre o chão e leve o peito em direção às pernas.']);
});
test('cachorro: em pé não começa, e o que não foi visto não conta', () => {
  assert.equal(dog([[STAND, 4]]).s.state, 'calibrando');
  for (const i of [11, 13, 15, 23, 25]) assert.ok(dog([[DOG, 3], [DOG, 4, (lm) => { lm[i].visibility = 0.1; return lm; }]]).s.hold.good < 3, String(i));
});
