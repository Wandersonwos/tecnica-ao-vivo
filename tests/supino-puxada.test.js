import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../js/core/session.js';
import { exercises } from '../js/exercises/index.js';
import { defaultLimits } from '../js/settings.js';
import { series, ASPECT, STAND } from './skeleton.js';

const OPT = { minVisibility: 0.6, lengthTolerance: 0.27, marginDeg: 5, marginSec: 0.2 };
const FLAT = { knee: 95, tibia: 5, trunk: -90 }, INC = { knee: 90, tibia: 0, trunk: -50 };
const flat = {
  top: { ...FLAT, arm: 88, elbow: 8 }, end: { ...FLAT, arm: -5, elbow: 90 }, hide: [11, 13, 23, 25], view: { scale: 1 / 3.6 }, first: true,
  faults: [['tronco', {}, { trunk: -114, arm: -30 }], ['amplitude', {}, { arm: 32, elbow: 70 }]],
};
const pull = (legs) => ({
  top: { ...legs, trunk: -4, arm: 165, elbow: 10 }, end: { ...legs, trunk: -12, arm: 20, elbow: 130 }, hide: [11, 13, 15, 23],
  faults: [['tronco', {}, { trunk: -29 }], ['encosto', { trunk: -27 }, { trunk: -38 }], ['amplitude', {}, { arm: 62, elbow: 105 }], ['extensao', { arm: 125, elbow: 48 }, {}]],
});
const CASES = {
  'supino-reto': flat, 'supino-fechado': flat,
  'supino-inclinado': {
    ...flat, top: { ...INC, arm: 132, elbow: 8 }, end: { ...INC, arm: 35, elbow: 95 },
    faults: [['tronco', {}, { trunk: -74, arm: 10 }], ['amplitude', {}, { arm: 72, elbow: 75 }]],
  },
  'puxada-alta-sentado': pull({ knee: 90, tibia: 0 }),
  'puxada-alta-ajoelhado': pull({ knee: 90, tibia: 88 }),
};
const run = (ex, frames) => {
  const s = new Session(ex, defaultLimits(ex), OPT), events = [];
  for (const { t, lm } of frames) events.push(...s.push(t, lm, ASPECT));
  return { s, events, verdicts: s.reps.map((r) => r.verdict), last: s.reps.at(-1) };
};
const failed = (rep) => rep.checks.filter((c) => c.status === 'corrigir').map((c) => c.id);

for (const [id, { top, end, faults, hide, view, first }] of Object.entries(CASES)) {
  const ex = exercises.find((e) => e.id === id);
  const make = (a = {}, b = {}, opt = {}) => series({ ...end, ...b }, { stand: { ...top, ...a }, top: { ...top, ...a }, down: 1.4, up: 1.6, ...opt, view: { ...view, ...opt.view } });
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
      assert.deepEqual(failed(last), [check], check);
      assert.ok(last.cue);
    }
    // Controla-se a volta da carga: no supino é a descida, na puxada é a subida.
    assert.equal(run(ex, make({}, {}, first ? { down: 0.35 } : { up: 0.4 })).last.cue, first ? 'Desça mais devagar.' : 'Volte mais devagar.');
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
test('supino: punho tapado não atrapalha', () => {
  const ex = exercises.find((e) => e.id === 'supino-reto');
  const { verdicts } = run(ex, series(flat.end, { stand: flat.top, top: flat.top, view: flat.view, alter: (lm) => { lm[15].visibility = 0.2; return lm; } }));
  assert.deepEqual(verdicts, ['boa', 'boa', 'boa']);
  // Sem ver o punho, emendar sem voltar ao alto ainda é apontado.
  const half = { ...FLAT, arm: 40, elbow: 50 };
  assert.equal(run(ex, series(flat.end, { stand: flat.top, top: half, view: flat.view })).s.reps[0].cue, 'Suba a barra até o fim.');
});
test('puxada ajoelhado: pés apontados para trás não invertem o lado', () => {
  const ex = exercises.find((e) => e.id === 'puxada-alta-ajoelhado'), { top, end } = CASES['puxada-alta-ajoelhado'];
  const alter = (lm) => { for (const [h, f] of [[29, 31], [30, 32]]) [lm[h], lm[f]] = [lm[f], lm[h]]; return lm; };
  assert.deepEqual(run(ex, series(end, { stand: top, top, down: 1.4, up: 1.6, alter })).verdicts, ['boa', 'boa', 'boa']);
});
