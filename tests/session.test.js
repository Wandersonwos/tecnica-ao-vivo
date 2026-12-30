import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../js/core/session.js';
import { exercises } from '../js/exercises/index.js';
import { defaultLimits } from '../js/settings.js';
import { framingHint } from '../js/core/framing.js';
import { series, landmarks, ASPECT, STAND } from './skeleton.js';

const byId = (id) => exercises.find((e) => e.id === id);
const squat = byId('agachamento-barra-atras'), rdl = byId('terra-romeno');
const free = byId('agachamento-livre'), goblet = byId('agachamento-goblet'), box = byId('agachamento-caixa'), split = byId('agachamento-passada');
const OPT = { minVisibility: 0.6, lengthTolerance: 0.27, marginDeg: 5, marginSec: 0.2 };
const SQ = { knee: 118, tibia: 30, trunk: 42 };       // coxa a +2° da paralela
const RD = { knee: 25, tibia: 0, trunk: 60 };         // quadril a 85°

function run(ex, frames, limits = {}) {
  const s = new Session(ex, { ...defaultLimits(ex), ...limits }, OPT);
  const events = [];
  for (const { t, lm } of frames) events.push(...s.push(t, lm, ASPECT).map((e) => ({ t, ...e })));
  return { s, events, verdicts: s.reps.map((r) => r.verdict), last: s.reps.at(-1) };
}
const status = (rep, id) => rep.checks.find((c) => c.id === id).status;

test('agachamento bom: conta e aprova, virado para os dois lados', () => {
  for (const dir of [1, -1]) {
    const { verdicts, events } = run(squat, series(SQ, { view: { dir, noise: 0.002 } }));
    assert.deepEqual(verdicts, ['boa', 'boa', 'boa']);
    assert.equal(events.filter((e) => e.type === 'pronto').length, 1);
    assert.equal(events.filter((e) => e.type === 'amplitude').length, 3);
  }
});
test('agachamento curto pede para descer mais', () => {
  const { last } = run(squat, series({ knee: 85, tibia: 25, trunk: 35 }));
  assert.equal(last.verdict, 'corrigir'); assert.equal(last.cue, 'Desça mais.');
});
test('na margem de erro é "atenção", não erro nem acerto', () => {
  const { last } = run(squat, series({ ...SQ, trunk: 53 }));
  assert.equal(last.verdict, 'atencao'); assert.equal(status(last, 'tronco'), 'atencao');
});
test('tronco muito inclinado e canela muito avançada são apontados', () => {
  assert.equal(status(run(squat, series({ ...SQ, trunk: 65 })).last, 'tronco'), 'corrigir');
  assert.equal(status(run(squat, series({ knee: 140, tibia: 55, trunk: 40 })).last, 'joelhos'), 'corrigir');
});
test('quadril subindo antes dos ombros é apontado', () => {
  const shape = (p, { c, f, down, hold, up }) => {
    const u = c === null ? 0 : (c - down - hold) / up;
    return u > 0 && u < 0.7 ? { ...p, trunk: 32 + 22 * Math.sin((Math.PI * u) / 0.7) } : { ...p, trunk: Math.min(p.trunk, 32) };
  };
  const { last } = run(squat, series({ ...SQ, trunk: 32 }, { shape }));
  assert.equal(last.cue, 'Suba o peito junto com o quadril.');
});
test('calcanhar levantado é apontado; pé tapado fica "não avaliado" sem reprovar', () => {
  assert.equal(status(run(squat, series({ ...SQ, heel: 25 })).last, 'calcanhar'), 'corrigir');
  const alter = (lm) => { lm[29].visibility = 0.1; return lm; };
  const { last } = run(squat, series(SQ, { alter }));
  assert.equal(status(last, 'calcanhar'), 'na'); assert.equal(last.verdict, 'boa');
});
test('ponto do calcanhar oscila, mas o tornozelo não sobe: não acusa', () => {
  const alter = (lm, { f }) => { lm[29].y -= 0.022 * f; return lm; };
  const { last, verdicts } = run(squat, series(SQ, { alter }));
  assert.equal(status(last, 'calcanhar'), 'na'); assert.deepEqual(verdicts, ['boa', 'boa', 'boa']);
});
test('enquadramento: diz para que lado ajustar', () => {
  const moved = (dx, dy, view) => landmarks(STAND, view).map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
  assert.equal(framingHint(landmarks(STAND), ASPECT), null);
  assert.equal(framingHint(landmarks(SQ), ASPECT), null, 'agachar não é estar longe');
  assert.equal(framingHint(null, ASPECT).id, 'ninguem');
  assert.equal(framingHint(moved(0, 0.1), ASPECT).id, 'baixo');
  assert.equal(framingHint(moved(0, -0.5), ASPECT).id, 'cima');
  assert.equal(framingHint(moved(0.48, 0), ASPECT).id, 'lado');
  assert.equal(framingHint(moved(0, 0.1, { scale: 0.8 }), ASPECT).id, 'afaste');
  assert.equal(framingHint(moved(0, 0, { scale: 0.15 }), ASPECT).id, 'perto');
});
test('descida rápida é apontada', () => {
  assert.equal(run(squat, series(SQ, { down: 0.9 })).last.cue, 'Desça mais devagar.');
});
test('limites ajustados mudam o resultado', () => {
  assert.equal(run(squat, series({ knee: 95, tibia: 25, trunk: 35 }), { coxa: 25 }).last.verdict, 'boa');
});

test('terra romeno bom é aprovado', () => {
  assert.deepEqual(run(rdl, series(RD, { view: { noise: 0.002 } })).verdicts, ['boa', 'boa', 'boa']);
});
test('terra romeno: joelho dobrado demais, esticado e curto', () => {
  assert.match(run(rdl, series({ knee: 60, tibia: 10, trunk: 60 })).last.cue, /Dobre menos/);
  assert.match(run(rdl, series({ knee: 1, tibia: 0, trunk: 75 }, { top: { knee: 1, tibia: 0, trunk: 3 } })).last.cue, /Destrave/);
  assert.match(run(rdl, series({ knee: 20, tibia: 0, trunk: 32 })).last.cue, /desça mais/);
});
test('terra romeno sem ficar em pé entre repetições: conta e pede extensão', () => {
  const { s } = run(rdl, series(RD, { top: { knee: 15, tibia: 0, trunk: 18 } }));
  assert.equal(s.reps.length, 3); assert.equal(s.reps[0].cue, 'Estenda o quadril até ficar em pé.');
  assert.equal(s.reps[2].verdict, 'boa');
});

test('ponto tapado durante o fundo: não avaliada, nunca "boa"', () => {
  const alter = (lm, { f }) => { if (f > 0.85) lm[25].visibility = 0.2; return lm; };
  const { verdicts } = run(squat, series(SQ, { alter }));
  assert.deepEqual(verdicts, ['naoAvaliada', 'naoAvaliada', 'naoAvaliada']);
});
test('um quadro ruim isolado no fundo não anula a repetição', () => {
  let hit = -1;
  const alter = (lm, { n, f }) => { if (f === 1 && hit !== n) { hit = n; lm[25].visibility = 0.2; } return lm; };
  assert.deepEqual(run(squat, series(SQ, { alter })).verdicts, ['boa', 'boa', 'boa']);
});
test('ponto errado com visibilidade alta (cabo na frente) também não passa', () => {
  const alter = (lm, { f }) => { if (f > 0.5) lm[25] = { x: 0.5, y: 0.45, visibility: 0.99 }; return lm; };
  const { verdicts } = run(squat, series(SQ, { alter }));
  assert.ok(verdicts.every((v) => v !== 'boa' && v !== 'atencao'), String(verdicts));
});
test('de frente ou cortado pela imagem: avisa e não conta', () => {
  const front = run(squat, series(SQ, { view: { turn: 1 } }));
  assert.equal(front.s.reps.length, 0); assert.equal(front.events[0].reason, 'naoLateral');
  const cut = run(squat, series(SQ, { view: { scale: 0.7 } }));
  assert.equal(cut.s.reps.length, 0); assert.equal(cut.events[0].reason, 'foraQuadro');
});
test('pessoa some: avisa, recalibra e volta a contar', () => {
  const frames = [...series(SQ, { reps: 1 })];
  const t0 = frames.at(-1).t;
  for (let i = 1; i <= 80; i++) frames.push({ t: t0 + i / 20, lm: null });
  for (const f of series(SQ, { reps: 1 })) frames.push({ t: t0 + 4.05 + f.t, lm: f.lm });
  const { events, verdicts } = run(squat, frames);
  assert.deepEqual(verdicts, ['boa', 'boa']);
  assert.deepEqual(events.map((e) => e.type).filter((x) => !['amplitude', 'repeticao'].includes(x)), ['pronto', 'semVisao', 'recalibrar', 'visaoVoltou', 'pronto']);
});
test('celular lento demais: não avalia', () => {
  assert.ok(run(squat, series(SQ, { fps: 5 })).verdicts.every((v) => v === 'naoAvaliada'));
});
test('meio agachamento de ajuste não conta; movimento em pé não conta', () => {
  assert.equal(run(squat, series({ knee: 35, tibia: 15, trunk: 15 })).s.reps.length, 0);
  assert.equal(run(rdl, series({ knee: 10, tibia: 3, trunk: 20 })).s.reps.length, 0);
});
/* ---------- Outros agachamentos ---------- */
const BOX = { knee: 105, tibia: 18, trunk: 40 };
const SP = { knee: 98, tibia: 12, trunk: 12 }, SPTOP = { knee: 18, tibia: 5, trunk: 5 };
const lunge = (bottom, opt = {}) => series(bottom, { stand: SPTOP, top: SPTOP, ...opt, view: { front: 'left', ...opt.view } });
const GOOD = [
  [free, SQ, series], [goblet, { ...SQ, trunk: 32 }, series], [box, BOX, series], [split, SP, lunge],
];
for (const [ex, good, make] of GOOD) {
  test(`${ex.id}: boa execução, dos dois lados`, () => {
    for (const dir of [1, -1]) assert.deepEqual(run(ex, make(good, { view: { dir, noise: 0.002 } })).verdicts, ['boa', 'boa', 'boa']);
  });
  test(`${ex.id}: cada defeito é apontado`, () => {
    const tibia = ex.limits.canela.default + 12;
    assert.equal(status(run(ex, make({ ...good, knee: 62 + good.tibia })).last, 'amplitude'), 'corrigir');
    assert.equal(status(run(ex, make({ ...good, trunk: ex.limits.tronco.default + 12 })).last, 'tronco'), 'corrigir');
    assert.equal(status(run(ex, make({ ...good, tibia, knee: 88 + tibia })).last, 'joelhos'), 'corrigir');
    assert.equal(status(run(ex, make({ ...good, heel: 25 })).last, 'calcanhar'), 'corrigir');
    assert.equal(status(run(ex, make(good, { down: 0.5 })).last, 'ritmo'), 'corrigir');
    const shape = (p, { c, f, down, hold, up }) => {
      const u = c === null ? 0 : (c - down - hold) / up;
      return u > 0 && u < 0.7 ? { ...p, trunk: 15 + 24 * Math.sin((Math.PI * u) / 0.7) } : { ...p, trunk: Math.min(p.trunk, 15) };
    };
    assert.equal(status(run(ex, make({ ...good, trunk: 15 }, { shape })).last, 'tronco'), 'corrigir');
  });
  test(`${ex.id}: joelho tapado no fundo nunca é "boa"`, () => {
    const alter = (lm, { f }) => { if (f > 0.85) lm[25].visibility = 0.2; return lm; };
    assert.deepEqual(run(ex, make(good, { alter })).verdicts, ['naoAvaliada', 'naoAvaliada', 'naoAvaliada']);
  });
}
test('caixa: pausa sentada não reprova', () => {
  assert.deepEqual(run(box, series(BOX, { hold: 2 })).verdicts, ['boa', 'boa', 'boa']);
});
test('passada: mede a perna da frente, mesmo que a de trás esteja mais visível', () => {
  const { s, verdicts } = run(split, lunge(SP, { view: { front: 'right' } }));
  assert.equal(s.side, 'right'); assert.deepEqual(verdicts, ['boa', 'boa', 'boa']);
});
test('passada: com os pés juntos avisa e não conta', () => {
  const { s, events } = run(split, series(SP));
  assert.equal(s.reps.length, 0); assert.equal(events[0].reason, 'passada');
});
test('passada: tornozelo de trás tapado não deixa começar', () => {
  const alter = (lm) => { lm[28].visibility = 0.1; return lm; };
  const { s, events } = run(split, lunge(SP, { alter }));
  assert.equal(s.reps.length, 0); assert.deepEqual(events[0].hidden, ['tornozelo de trás']);
});
test('passada: trocar de perna recalibra e mede a outra', () => {
  const frames = [...lunge(SP, { reps: 1 })];
  const t0 = frames.at(-1).t + 0.05;
  for (const f of lunge(SP, { reps: 1, lead: 5, view: { front: 'right' } })) frames.push({ t: t0 + f.t, lm: f.lm });
  const { s, events, verdicts } = run(split, frames);
  assert.deepEqual(verdicts, ['boa', 'boa']); assert.equal(s.side, 'right');
  assert.ok(events.some((e) => e.type === 'recalibrar'));
});

test('módulos de exercício têm tudo o que o app usa', () => {
  const ids = new Set();
  for (const ex of exercises) {
    assert.ok(ex.id && ex.name && ex.machine && ex.short && ex.notSeen && ex.setup.length); assert.ok(!ids.has(ex.id)); ids.add(ex.id);
    for (const l of Object.values(ex.limits)) assert.ok(l.label && l.why && l.min <= l.default && l.default <= l.max && l.step > 0);
    for (const c of ex.checks) assert.ok(c.id && c.label && c.evaluate);
    if (ex.hold) assert.ok(ex.hold.inPose && ex.startPose);
    else assert.ok(ex.reps.end < ex.reps.start && ex.reps.start < ex.reps.minRange);
  }
});
