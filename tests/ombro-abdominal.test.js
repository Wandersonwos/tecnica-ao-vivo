import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../js/core/session.js';
import { exercises } from '../js/exercises/index.js';
import { defaultLimits } from '../js/settings.js';
import { Guide } from '../js/core/guia.js';
import { series, landmarks, ASPECT, STAND } from './skeleton.js';

const OPT = { minVisibility: 0.6, lengthTolerance: 0.27, marginDeg: 5, marginSec: 0.2 };
const BENT = { knee: 25, tibia: 8, trunk: 55 }, UPRIGHT = { knee: 15, tibia: 6, trunk: 0 }, KNEEL = { knee: 95, tibia: 88 };
const CASES = {
  'crucifixo-inverso': {
    top: { ...BENT, arm: 55, elbow: 12, open: 5, openFore: 5 }, end: { ...BENT, arm: 58, elbow: 12, open: 80, openFore: 80 }, hide: [11, 13, 15, 23],
    faults: [['inclinacao', { trunk: 25, arm: 25 }, { trunk: 25, arm: 28 }], ['tronco', {}, { trunk: 28, arm: 30 }], ['amplitude', {}, { open: 57, openFore: 57 }]],
  },
  'face-pull': {
    top: { ...UPRIGHT, arm: 100, elbow: 5, open: 5, openFore: 5 }, end: { ...UPRIGHT, arm: 85, elbow: 65, open: 75, openFore: 40 }, hide: [11, 13, 15, 23],
    faults: [['tronco', {}, { trunk: -24, arm: 105 }], ['amplitude', {}, { arm: 90, elbow: 30, open: 45, openFore: 45 }],
      ['altura', {}, { arm: 80, elbow: -30, open: 75, openFore: 55 }], ['cotovelo', {}, { arm: 12, elbow: 160, open: 30, openFore: 10 }]],
  },
  'abdominal-corda': {
    top: { ...KNEEL, trunk: 12, arm: 115, elbow: 120 }, end: { ...KNEEL, trunk: 65, arm: 115, elbow: 120 }, hide: [11, 13, 23, 25], view: { scale: 1 / 3.6 },
    faults: [['quadril', {}, { knee: 125 }], ['amplitude', {}, { trunk: 42 }]],
  },
};
const run = (ex, frames) => {
  const s = new Session(ex, defaultLimits(ex), OPT), events = [];
  for (const { t, lm } of frames) events.push(...s.push(t, lm, ASPECT));
  return { s, events, verdicts: s.reps.map((r) => r.verdict), last: s.reps.at(-1) };
};
const failed = (rep) => rep.checks.filter((c) => c.status === 'corrigir').map((c) => c.id);

for (const [id, { top, end, faults, hide, view }] of Object.entries(CASES)) {
  const ex = exercises.find((e) => e.id === id);
  const make = (a = {}, b = {}, opt = {}) => series({ ...end, ...b }, { stand: { ...top, ...a }, top: { ...top, ...a }, down: 1.3, up: 1.6, ...opt, view: { ...view, ...opt.view } });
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
      assert.deepEqual(failed(last), [check], `${check}: ${JSON.stringify(last.checks.map((c) => [c.id, c.status, c.value]))}`);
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
test('abdominal: punho tapado não atrapalha', () => {
  const { top, end, view } = CASES['abdominal-corda'];
  const alter = (lm) => { lm[15].visibility = 0.1; return lm; };
  assert.deepEqual(run(exercises.find((e) => e.id === 'abdominal-corda'), series(end, { stand: top, top, down: 1.3, up: 1.6, alter, view })).verdicts, ['boa', 'boa', 'boa']);
});
test('segurar a corda no início não parece o sinal de "terminei"', () => {
  const FAR = [12, 14, 16]; // do lado de lá, o braço some
  for (const [id, pose] of [['face-pull', { ...UPRIGHT, arm: 135, elbow: 5 }], ['abdominal-corda', CASES['abdominal-corda'].top]]) {
    const ex = exercises.find((e) => e.id === id);
    const guide = new Guide([{ reps: 10, rest: 60 }, { reps: 10, rest: 60 }], () => new Session(ex, defaultLimits(ex), OPT));
    const [down, up] = [{ ...pose, arm: 0, elbow: 5 }, pose].map((p) => {
      const lm = landmarks(p, CASES[id].view);
      for (const i of FAR) lm[i].visibility = 0.1;
      return lm;
    });
    for (let t = 0; t < 14; t += 1 / 30) guide.push(t, t < 5 ? down : up, ASPECT); // pega a corda depois do anúncio
    assert.equal(guide.index, 0, id);
    assert.equal(guide.phase, 'camera', id);
  }
});
