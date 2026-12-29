import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../js/core/session.js';
import { exercises } from '../js/exercises/index.js';
import { defaultLimits } from '../js/settings.js';
import { series, landmarks, ASPECT, STAND } from './skeleton.js';

const OPT = { minVisibility: 0.6, lengthTolerance: 0.27, marginDeg: 5, marginSec: 0.2 };
const LEG = { knee: 20, tibia: 6 };
// início, fim e, para cada defeito: [critério, mudanças no início, mudanças no fim, opções]
const CASES = {
  'remada-curvada': {
    top: { ...LEG, trunk: 50, arm: 50, elbow: 8 }, end: { ...LEG, trunk: 50, arm: -15, elbow: 85 },
    faults: [['inclinacao', { trunk: 22, arm: 40 }, { trunk: 22 }], ['tronco', {}, { trunk: 26 }], ['amplitude', {}, { arm: 21 }]],
  },
  'rosca-direta': {
    top: { ...LEG, trunk: 3, arm: 2, elbow: 12 }, end: { ...LEG, trunk: 3, arm: 10, elbow: 128 },
    faults: [['tronco', {}, { trunk: -20 }], ['cotovelo', {}, { arm: 45 }], ['amplitude', {}, { elbow: 85 }], ['extensao', { elbow: 48 }, {}]],
  },
  'triceps-corda': {
    top: { ...LEG, trunk: 10, arm: 8, elbow: 98 }, end: { ...LEG, trunk: 10, arm: 4, elbow: 6 },
    faults: [['cotovelo', { arm: 45 }, { arm: 4 }], ['tronco', {}, { trunk: 32 }], ['amplitude', {}, { elbow: 32 }], ['volta', { elbow: 64 }, {}]],
  },
  'puxada-bracos-estendidos': {
    top: { ...LEG, trunk: 35, arm: 125, elbow: 15 }, end: { ...LEG, trunk: 35, arm: 8, elbow: 15 },
    faults: [['cotovelo', {}, { elbow: 60 }], ['tronco', {}, { trunk: 12 }], ['amplitude', {}, { arm: 34 }]],
  },
};
const run = (ex, frames) => {
  const s = new Session(ex, defaultLimits(ex), OPT), events = [];
  for (const { t, lm } of frames) events.push(...s.push(t, lm, ASPECT));
  return { s, events, verdicts: s.reps.map((r) => r.verdict), last: s.reps.at(-1) };
};

for (const [id, { top, end, faults }] of Object.entries(CASES)) {
  const ex = exercises.find((e) => e.id === id);
  const make = (a = {}, b = {}, opt = {}) => series({ ...end, ...b }, { stand: { ...top, ...a }, top: { ...top, ...a }, down: 1.2, up: 1.6, ...opt });
  test(`${id}: boa execução, dos dois lados`, () => {
    for (const dir of [1, -1]) {
      const { verdicts, events } = run(ex, make({}, {}, { view: { dir, noise: 0.002 } }));
      assert.deepEqual(verdicts, ['boa', 'boa', 'boa']); assert.equal(events.filter((e) => e.type === 'amplitude').length, 3);
    }
  });
  test(`${id}: cada defeito é apontado, e só ele`, () => {
    for (const [check, a, b] of faults) {
      const { last } = run(ex, make(a, b));
      assert.ok(last, `${check}: não contou`);
      assert.deepEqual(last.checks.filter((c) => c.status === 'corrigir').map((c) => c.id), [check]);
      assert.ok(last.cue);
    }
    assert.equal(run(ex, make({}, {}, { up: 0.5 })).last.cue, 'Volte mais devagar.');
  });
  test(`${id}: emendar repetições sem voltar ao início é apontado`, () => {
    const mid = Object.fromEntries(Object.keys(top).map((k) => [k, top[k] + (end[k] - top[k]) * 0.35]));
    const { s } = run(ex, series(end, { stand: top, top: mid, down: 1.2, up: 1.6 }));
    assert.equal(s.reps.length, 3); assert.equal(s.reps[0].verdict, 'corrigir');
  });
  test(`${id}: ponto necessário tapado nunca é "boa"`, () => {
    for (const i of id === 'remada-curvada' ? [11, 13, 23] : [11, 13, 15, 23]) {
      const alter = (lm, { f }) => { if (f > 0.8) lm[i].visibility = 0.2; return lm; };
      const { verdicts } = run(ex, make({}, {}, { alter }));
      assert.deepEqual(verdicts, ['naoAvaliada', 'naoAvaliada', 'naoAvaliada']);
    }
  });
  test(`${id}: tornozelo tapado não atrapalha`, () => {
    assert.deepEqual(run(ex, make({}, {}, { alter: (lm) => { lm[27].visibility = 0.1; return lm; } })).verdicts, ['boa', 'boa', 'boa']);
  });
  test(`${id}: agachar ou pegar a carga não começa nem conta`, () => {
    const { s } = run(ex, series({ knee: 100, tibia: 25, trunk: 45, arm: 45, elbow: 5 }, { stand: { ...STAND, arm: id === 'rosca-direta' ? 60 : 0, elbow: 5 }, top: { ...STAND, arm: id === 'rosca-direta' ? 60 : 0, elbow: 5 } }));
    assert.equal(s.reps.length, 0);
  });
}

test('remada-curvada: punho tapado no alto não impede avaliar', () => {
  const ex = exercises.find((e) => e.id === 'remada-curvada'), { top, end } = CASES['remada-curvada'];
  const alter = (lm, { f }) => { if (f > 0.6) lm[15].visibility = 0.2; return lm; };
  assert.deepEqual(run(ex, series(end, { stand: top, top, down: 1.2, up: 1.6, alter })).verdicts, ['boa', 'boa', 'boa']);
});
