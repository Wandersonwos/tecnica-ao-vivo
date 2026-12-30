import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../js/core/session.js';
import { Guide } from '../js/core/guia.js';
import { exercises } from '../js/exercises/index.js';
import { defaultLimits } from '../js/settings.js';
import { series, landmarks, ASPECT, STAND } from './skeleton.js';

const OPT = { minVisibility: 0.6, lengthTolerance: 0.27, marginDeg: 5, marginSec: 0.2 };
const find = (id) => exercises.find((e) => e.id === id);
const WIDE = { scale: 1 / 3.6 }; // deitado ocupa mais largura
const CASES = {
  'supino-em-pe': {
    top: { knee: 20, tibia: 8, trunk: 5, arm: -20, elbow: 110 }, end: { knee: 20, tibia: 8, trunk: 5, arm: 80, elbow: 10 }, hide: [11, 13, 15, 23],
    faults: [['tronco', {}, { trunk: 32 }], ['extensao', {}, { elbow: 50 }], ['recuo', { arm: 12, elbow: 92 }, {}]],
  },
  'desenvolvimento-sentado': {
    top: { knee: 90, tibia: 0, trunk: -5, arm: 40, elbow: 130 }, end: { knee: 90, tibia: 0, trunk: -5, arm: 170, elbow: 8 }, hide: [11, 13, 15, 23],
    faults: [['tronco', {}, { trunk: -32, arm: 145 }], ['extensao', {}, { arm: 135, elbow: 45 }], ['baixo', { arm: 85, elbow: 90 }, {}]],
  },
  'elevacao-pelvica-banco': {
    top: { knee: 100, tibia: -14, trunk: -55 }, end: { knee: 90, tibia: 0, trunk: -90 }, hide: [11, 23, 25, 27], view: WIDE,
    faults: [['amplitude', {}, { knee: 96, tibia: -8, trunk: -72 }], ['excesso', {}, { knee: 85, tibia: 0, trunk: -110 }],
      ['canela', {}, { knee: 60, tibia: -34, trunk: -92 }], ['canela', {}, { knee: 124, tibia: 34, trunk: -92 }]],
  },
  ponte: {
    top: { knee: 113, tibia: -30, trunk: -92 }, end: { knee: 97, tibia: -17, trunk: -114 }, hide: [11, 23, 25, 27], view: WIDE,
    faults: [['amplitude', {}, { knee: 105, tibia: -24, trunk: -104 }], ['excesso', {}, { knee: 80, tibia: -17, trunk: -119 }]],
  },
};
const run = (ex, frames) => {
  const s = new Session(ex, defaultLimits(ex), OPT), events = [];
  for (const { t, lm } of frames) events.push(...s.push(t, lm, ASPECT));
  return { s, events, verdicts: s.reps.map((r) => r.verdict), last: s.reps.at(-1) };
};
const failed = (rep) => rep.checks.filter((c) => c.status === 'corrigir').map((c) => c.id);

for (const [id, { top, end, faults, hide, view }] of Object.entries(CASES)) {
  const ex = find(id);
  const make = (a = {}, b = {}, opt = {}) => series({ ...end, ...b }, { stand: { ...top, ...a }, top: { ...top, ...a }, down: 1.2, up: 1.6, ...opt, view: { ...view, ...opt.view } });
  test(`${id}: boa execução, dos dois lados`, () => {
    for (const dir of [1, -1]) {
      const { verdicts, events } = run(ex, make({}, {}, { view: { dir, noise: 0.002 } }));
      assert.deepEqual(verdicts, ['boa', 'boa', 'boa']);
      assert.equal(events.filter((e) => e.type === 'amplitude').length, 3);
    }
  });
  test(`${id}: cada defeito é apontado, e só ele`, () => {
    for (const [check, a, b] of faults) {
      const { last } = run(ex, make(a, b));
      assert.ok(last, `${check}: não contou`);
      assert.deepEqual(failed(last), [check]);
      assert.ok(last.cue);
    }
    assert.equal(run(ex, make({}, {}, { up: 0.4 })).last.cue, 'Volte mais devagar.');
  });
  test(`${id}: ponto necessário tapado nunca é "boa"`, () => {
    for (const i of hide) {
      const alter = (lm, { f }) => { if (f > 0.8) lm[i].visibility = 0.2; return lm; };
      assert.deepEqual(run(ex, make({}, {}, { alter })).verdicts, ['naoAvaliada', 'naoAvaliada', 'naoAvaliada']);
    }
  });
  test(`${id}: agachar em pé não conta`, () => {
    assert.equal(run(ex, series({ knee: 110, tibia: 30, trunk: 35, arm: 30, elbow: 5 }, { stand: { ...STAND, arm: 0, elbow: 5 }, top: { ...STAND, arm: 0, elbow: 5 } })).s.reps.length, 0);
  });
}

// Thruster: duas partes seguidas. keys: [segundos, pose]
const RACK = { knee: 8, tibia: 4, trunk: 2, arm: 45, elbow: 125 };
const SQUAT = { knee: 118, tibia: 32, trunk: 18, arm: 55, elbow: 125 };
const DRIVE = { knee: 12, tibia: 5, trunk: 6, arm: 60, elbow: 118 };
const UP = { knee: 8, tibia: 4, trunk: 0, arm: 172, elbow: 8 };
function* thruster({ squat = {}, drive = {}, up = {}, reps = 3, alter = (lm) => lm, view } = {}) {
  const cycle = [[1, { ...SQUAT, ...squat }], [0.15, { ...SQUAT, ...squat }], [0.6, { ...DRIVE, ...drive }], [0.5, { ...UP, ...up }], [0.2, { ...UP, ...up }], [0.7, RACK]];
  let from = RACK, t = 0;
  for (const [sec, to, n] of [[2, RACK], ...Array.from({ length: reps }, () => cycle).flat()]) {
    for (let i = 0; i < Math.round(sec * 20); i++, t += 0.05) {
      const f = (1 - Math.cos((Math.PI * i) / (sec * 20))) / 2;
      const pose = Object.fromEntries(Object.keys(RACK).map((k) => [k, from[k] + (to[k] - from[k]) * f]));
      yield { t, lm: alter(landmarks(pose, view), pose, n) };
    }
    from = to;
  }
  for (let i = 0; i < 10; i++, t += 0.05) yield { t, lm: landmarks(RACK, view) };
}
test('thruster: boa execução, dos dois lados', () => {
  for (const dir of [1, -1]) assert.deepEqual(run(find('thruster'), thruster({ view: { dir, noise: 0.002 } })).verdicts, ['boa', 'boa', 'boa']);
});
test('thruster: cada defeito é apontado, e só ele', () => {
  for (const [id, o] of [['amplitude', { squat: { knee: 80, tibia: 24 } }], ['tronco', { squat: { trunk: 56 } }], ['ordem', { drive: { knee: 75, tibia: 22, trunk: 12, arm: 80, elbow: 80 } }], ['extensao', { up: { arm: 140, elbow: 45 } }]]) {
    const { last } = run(find('thruster'), thruster(o));
    assert.deepEqual(failed(last), [id]);
  }
  // Só o desenvolvimento, sem agachar.
  assert.deepEqual(failed(run(find('thruster'), thruster({ squat: RACK, drive: RACK })).last), ['amplitude']);
});
test('thruster: agachamento tapado nunca é "boa"', () => {
  const alter = (lm, pose) => { if (pose.knee > 40) lm[25].visibility = 0.2; return lm; };
  assert.ok(run(find('thruster'), thruster({ alter })).verdicts.every((v) => v !== 'boa'));
});

test('segurar a carga no alto, com o outro braço escondido, não encerra a série', () => {
  for (const [id, pose, secs, ends] of [['desenvolvimento-sentado', CASES['desenvolvimento-sentado'].end, 3, 4], ['puxada-bracos-estendidos', { knee: 20, tibia: 6, trunk: 30, arm: 150, elbow: 5 }, 8, 10]]) {
    const step = { reps: 8, rest: 30 };
    const g = new Guide([step, step], () => new Session(find(id), defaultLimits(find(id)), OPT));
    const lm = () => { const l = landmarks(pose); for (const i of [12, 14, 16]) l[i].visibility = 0.1; return l; };
    let t = 0; const seen = [];
    for (; t < 4.5; t += 0.05) seen.push(...g.push(t, landmarks(STAND), ASPECT));
    for (const end = t + secs; t < end; t += 0.05) seen.push(...g.push(t, lm(), ASPECT));
    assert.ok(!seen.some((e) => e.type === 'serie'), id);
    for (const end = t + 3; t < end; t += 0.05) seen.push(...g.push(t, lm(), ASPECT));
    assert.ok(seen.some((e) => e.type === 'serie'), `${id}: segurar ${ends} s ainda encerra`);
  }
});
