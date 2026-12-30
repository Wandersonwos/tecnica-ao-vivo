import test from 'node:test';
import assert from 'node:assert/strict';
import { keyFrom, lock, unlock, validate, itemsOf, stepsOf, upcoming } from '../js/core/treino.js';
import { Guide, ArmSignal } from '../js/core/guia.js';
import { Session } from '../js/core/session.js';
import { exerciseFor, nameOf } from '../js/nomes.js';
import { defaultLimits } from '../js/settings.js';
import { series, landmarks, ASPECT, STAND } from './skeleton.js';

const DATA = {
  v: 1, p: 'Teste', x: ['Barbell Squat', 'Standing Horizontal Woodchops', 'Chest Stretch', 'Bodyweight  Squat'],
  w: [['Treino X', [[0, 0, [[1, 'r', 2, 10], [1, 'r', 3, 20]]], [1, 0, [[1, 'r', 8, 5]]], [2, 1, [[1, 's', 30, 10]]], [3, 0, [[1, 's', 15, 0]]]]]],
  d: [['2030-01-05', 0], ['2030-01-02', 0]],
};
const OPT = { minVisibility: 0.6, lengthTolerance: 0.27, marginDeg: 5, marginSec: 0.2 };
const SQ = { knee: 118, tibia: 30, trunk: 42 };
const sessionFor = (step) => { const ex = exerciseFor(step.machine); return ex && new Session(ex, defaultLimits(ex), OPT); };
const STEPS = stepsOf(itemsOf(DATA, 0));

/** Levanta o braço esquerdo; o direito fica como em `other`. */
function arm(other = 'baixo', pose = STAND) {
  const lm = landmarks(pose);
  const s = lm[11];
  lm[13] = { x: s.x, y: s.y - 0.1, visibility: 0.9 }; lm[15] = { x: s.x, y: s.y - 0.2, visibility: 0.9 };
  lm[12].visibility = lm[14].visibility = lm[16].visibility = 0.9;
  lm[14] = { x: s.x, y: s.y + (other === 'cima' ? -0.1 : 0.1), visibility: 0.9 };
  lm[16] = { x: s.x, y: s.y + (other === 'cima' ? -0.2 : 0.2), visibility: 0.9 };
  return lm;
}
/** Empurra quadros parados até o tempo pedido. */
function wait(g, from, secs, lm = landmarks(STAND)) {
  const out = [];
  for (let i = 1; i <= secs * 20; i++) out.push(...g.push(from + i / 20, lm, ASPECT));
  return { t: from + secs, types: out.map((e) => e.type), events: out };
}
function squat(g, from, reps) {
  const out = []; let t = from;
  for (const f of series(SQ, { reps, lead: 1 })) { t = from + 0.05 + f.t; out.push(...g.push(t, f.lm, ASPECT)); }
  return { t, types: out.map((e) => e.type) };
}

test('treinos cifrados: abrem com o código, sem ligar para traços e maiúsculas', async () => {
  const s = btoa('sal de teste 123'), content = { at: '2030-01-01', t: [DATA] };
  const key = await keyFrom('ABCD-EFGH-2345', { s });
  const file = await lock(content, key, s);
  assert.deepEqual(await unlock(file, await keyFrom(' abcd efgh2345', file)), content);
  assert.ok(!JSON.stringify(file).includes('Treino') && !atob(file.c).includes('Teste'));
  await assert.rejects(unlock(file, await keyFrom('ABCD-EFGH-2346', file)));
  const bytes = [...atob(file.c)]; bytes[5] = String.fromCharCode(bytes[5].charCodeAt(0) ^ 1);
  await assert.rejects(unlock({ ...file, c: btoa(bytes.join('')) }, key)); // arquivo alterado
});
test('formato estranho é recusado', () => {
  for (const bad of [{}, { ...DATA, v: 2 }, { ...DATA, p: '' }, { ...DATA, d: [['amanhã', 0]] }, { ...DATA, d: [['2030-01-02', 9]] },
    { ...DATA, w: [['X', [[99, 0, [[1, 'r', 8, 5]]]]]] }, { ...DATA, w: [['X', [[0, 0, [[1e9, 'r', 8, 5]]]]]] }]) assert.throws(() => validate(bad));
});
test('lista: de hoje em diante, por data', () => {
  assert.deepEqual(upcoming(DATA, '2030-01-02'), [{ date: '2030-01-02', w: 0 }, { date: '2030-01-05', w: 0 }]);
  assert.deepEqual(upcoming(DATA, '2030-01-03').map((x) => x.date), ['2030-01-05']);
  assert.deepEqual(upcoming(DATA, '2030-02-01'), []);
});
test('séries: ordem da máquina, dois lados e ordem alterada', () => {
  assert.deepEqual(STEPS.map((s) => [s.item, s.set, s.total, s.side, s.reps ?? `${s.secs}s`]),
    [[0, 1, 2, 0, 2], [0, 2, 2, 0, 3], [1, 1, 1, 0, 8], [2, 1, 1, 1, '30s'], [2, 1, 1, 2, '30s'], [3, 1, 1, 0, '15s']]);
  assert.deepEqual(stepsOf(itemsOf(DATA, 0), [2, 0]).map((s) => s.item), [2, 2, 0, 0]);
});
test('nomes: espaços a mais não atrapalham e desconhecido mostra o original', () => {
  assert.equal(exerciseFor('Bodyweight  Squat').id, 'agachamento-livre');
  assert.equal(exerciseFor('Dual-Handle Romanian Deadlift').id, 'terra-romeno');
  assert.equal(exerciseFor('Chest Stretch'), null);
  assert.equal(nameOf('Nova  Coisa'), 'Nova Coisa');
});

test('treino inteiro sem tocar no celular', () => {
  const g = new Guide(STEPS, sessionFor);
  let r = wait(g, 0, 2); assert.deepEqual(r.types, ['agora']); assert.equal(g.active, null); // no anúncio não há medição
  r = wait(g, r.t, 2.1); assert.ok(g.active.frame); assert.equal(g.phase, 'camera');
  r = squat(g, r.t, 2);                                    // 2 repetições pedidas
  assert.equal(r.types.filter((x) => x === 'repeticao').length, 2);
  assert.deepEqual(r.types.slice(-3), ['repeticao', 'serie', 'descanso']);
  r = wait(g, r.t, 14.5); assert.equal(g.index, 1); assert.equal(g.phase, 'camera');
  r = squat(g, r.t, 2);                                    // só 2 de 3: encerra por ficar parado
  assert.equal(g.phase, 'camera');
  r = wait(g, r.t, 20.5); assert.ok(r.types.includes('serie')); assert.equal(g.results[1].reps.length, 2);
  r = wait(g, r.t, 4.5); assert.equal(g.step.machine, 'Standing Horizontal Woodchops'); assert.equal(g.phase, 'espera');
  r = wait(g, r.t, 60); assert.equal(g.phase, 'espera');   // sem câmera e por repetições: espera o sinal
  r = wait(g, r.t, 2, arm()); assert.equal(g.phase, 'descanso');
  r = wait(g, r.t, 5 + 4 + 6 + 1); assert.equal(g.phase, 'tempo'); assert.equal(g.step.side, 1);
  r = wait(g, r.t, 10, arm()); assert.equal(g.phase, 'tempo'); // braço para cima não encerra alongamento
  r = wait(g, r.t, 20); assert.equal(g.phase, 'descanso'); assert.equal(g.next.side, 2);
  r = wait(g, r.t, 10 + 4 + 6 + 30 + 1); assert.equal(g.phase, 'descanso');
  r = wait(g, r.t, 10 + 4 + 2); assert.equal(g.phase, 'tempo');
  r = squat(g, r.t, 4); r = wait(g, r.t, 5);
  assert.equal(g.phase, 'fim'); assert.ok(g.results.at(-1).reps.length >= 2); assert.equal(g.results.length, 6);
  assert.deepEqual(g.push(r.t + 1, null, ASPECT), []); assert.deepEqual(g.skip(), []);
});
test('por tempo, sem ver a pessoa, o relógio começa assim mesmo', () => {
  const g = new Guide(STEPS.slice(-1), sessionFor);
  const r = wait(g, 0, 26, null); assert.equal(g.phase, 'tempo'); assert.ok(r.types.includes('valendo'));
  wait(g, 26, 15); assert.equal(g.phase, 'fim'); assert.equal(g.results[0].reps.length, 0);
});
test('botão Próximo encerra a série e depois o descanso', () => {
  const g = new Guide(STEPS, sessionFor);
  wait(g, 0, 5); assert.equal(g.skip().at(-1).type, 'descanso');
  assert.equal(g.skip()[0].type, 'agora'); assert.equal(g.index, 1);
});
test('sinal: um braço só, por 1,5 s, e só vale de novo depois de baixar', () => {
  const count = (lms) => { const a = new ArmSignal(); return lms.flatMap(([lm, s]) => Array(s * 20).fill(lm)).filter((lm, i) => a.push(i / 20, lm, ASPECT)).length; };
  assert.equal(count([[arm(), 1]]), 0);
  assert.equal(count([[arm(), 6]]), 1);
  assert.equal(count([[arm(), 3], [arm('baixo'), 1], [landmarks(STAND), 1], [arm(), 3]]), 2);
  assert.equal(count([[arm('cima'), 5]]), 0); // os dois braços: desenvolvimento, puxada
  assert.equal(count([[landmarks(STAND), 5]]), 0);
  assert.equal(count([[landmarks(SQ), 5]]), 0);
});
