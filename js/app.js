import { exercises } from './exercises/index.js';
import { settings, save, limitsFor } from './settings.js';
import { Session } from './core/session.js';
import { REASONS } from './core/quality.js';
import { framingHint } from './core/framing.js';
import { openCamera, openFile, closeSource, keepAwake, tilt, CameraError } from './camera.js';
import { say, hush, ping, unlockSound, voiceStatus } from './voice.js';
import { draw } from './overlay.js';
import { initDiagnostics } from './diagnostics.js';
import { fmt } from './format.js';
import { Guide } from './core/guia.js';
import { exerciseFor, nameOf } from './nomes.js';
import { initDay, renderDay, pendingSteps, markDone, sideText } from './dia.js';

const $ = (id) => document.getElementById(id);
const video = $('video'), canvas = $('desenho');
const VERDICT = { boa: 'Boa', atencao: 'No limite', corrigir: 'Corrigir', naoAvaliada: 'Não avaliada' };
const PHASE = { calibrando: 'Conferindo a posição', topo: 'Pronto', descida: 'Descendo', subida: 'Subindo', ida: 'Empurrando', volta: 'Voltando', puxada: 'Puxando', segurando: 'Segurando', extensao: 'Estendendo', abertura: 'Abrindo' };
/** Remada e rosca começam subindo; ao empurrar para a frente, é ida e volta. */
const phaseWords = (ex) => ex.words ?? (ex.pullsUp ? ['subida', 'descida'] : ['descida', 'subida']);
const phaseText = (p) => {
  const w = { descida: 0, subida: 1 }[p];
  return w === undefined ? PHASE[p] : PHASE[phaseWords(exercise)[w]];
};

let exercise = exercises.find((e) => e.id === settings.exercise) ?? exercises[0];
let limits = limitsFor(exercise);
let run = null;   // série em andamento
let last = null;  // última série, para resumo e CSV

const startHint = () => REASONS[exercise.startReason ?? 'fiqueEmPe'].screen;

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const show = (name) => { document.body.dataset.screen = name; scrollTo(0, 0); };

/* ---------- Início ---------- */
function renderHome() {
  $('dicas').replaceChildren(...exercise.setup.map((t) => el('li', { textContent: t })));
  $('nao-ve').textContent = exercise.notSeen;
}
for (const ex of exercises) {
  const input = el('input', { type: 'radio', name: 'ex', value: ex.id, checked: ex === exercise });
  input.onchange = () => {
    exercise = ex; limits = limitsFor(ex); settings.exercise = ex.id; save(); renderHome(); diag.refresh();
  };
  $('lista-exercicios').append(el('label', {}, input, el('span', {}, ex.name, el('small', { lang: 'en', textContent: ex.machine }))));
}
const bind = (id, key, prop, cast = (v) => v) => {
  $(id)[prop] = settings[key];
  $(id).addEventListener('change', () => { settings[key] = cast($(id)[prop]); save(); });
};
bind('op-camera', 'camera', 'value');
bind('op-countdown', 'countdown', 'value', Number);
bind('op-model', 'model', 'value');
bind('op-voice', 'voice', 'checked');
bind('op-count', 'countAloud', 'checked');
$('op-cpu').checked = settings.delegate === 'CPU';
$('op-cpu').onchange = () => { settings.delegate = $('op-cpu').checked ? 'CPU' : 'GPU'; save(); };

$('testar-voz').onclick = () => {
  unlockSound();
  say('Três. Desça mais.', { force: true });
  const s = voiceStatus();
  $('aviso-voz').hidden = s === 'ok';
  $('aviso-voz').textContent = s === 'sem-suporte'
    ? 'Este navegador não fala. As correções aparecem na tela.'
    : 'Não achei voz em português. Instale em Configurações do Android, Conversão de texto em voz.';
};

/* ---------- Ao vivo ---------- */
function message(text, status = 'na') {
  const r = $('recado');
  if (r.textContent !== text) r.textContent = text;
  r.dataset.status = status;
}

/** Fora das séries avaliadas não há o que medir. */
const IDLE = { frame: { ok: false, reason: null, hidden: [], points: null, m: null }, reps: [], phase: 'topo', state: 'parado', warned: false };

async function start(file = null, steps = null) {
  if (run) return;
  unlockSound();
  hush();
  const me = run = { file, frames: 0, fps: null, log: [], countdown: file ? 0 : settings.countdown, armed: false, session: null };
  if (steps) {
    me.steps = steps;
    me.guide = new Guide(steps, (step) => {
      const ex = exerciseFor(step.machine);
      if (!ex || (ex.hold && !step.secs)) return null;
      exercise = ex; limits = limitsFor(ex); diag.refresh();
      return new Session(ex, limits, settings);
    });
    me.session = IDLE;
  } else me.session = new Session(exercise, limits, settings);
  $('proximo').hidden = $('depois').hidden = !steps;
  $('depois').textContent = '';
  $('terminar').textContent = steps ? 'Terminar' : 'Terminar série';
  show('aovivo');
  $('contagem').textContent = '0';
  $('criterios').replaceChildren();
  $('fase').textContent = steps ? nameOf(steps[0].machine) : exercise.name;
  setBlind(false);
  gauge(0);
  $('lente').hidden = true;
  message(file ? 'Abrindo o vídeo…' : 'Abrindo a câmera…');
  try {
    video.onended = file ? () => finish() : null;
    if (file) await openFile(video, file); else await openLens(me);
    if (run !== me) return closeSource(video);
    if (file) video.pause();
    keepAwake(true);
    message('Carregando o modelo…');
    const { loadPose, detect } = await import('./pose.js');
    const pose = await loadPose(settings.model, settings.delegate);
    if (run !== me) return;
    me.pose = pose; me.detect = detect;
    // A primeira detecção é lenta; feita aqui, não custa o começo da série.
    if (video.readyState < 2) await new Promise((r) => video.addEventListener('loadeddata', r, { once: true }));
    detect(pose, video);
    cacheLoaded();
    // Meia velocidade: dá tempo de analisar mais quadros. O ritmo usa o tempo do vídeo, não o do relógio.
    if (file) { video.currentTime = 0; await video.play(); video.playbackRate = 0.5; }
    fitStage();
    me.startedAt = performance.now();
    if (!me.countdown) me.armed = true;
    else say('Posicione-se.');
    schedule(me);
  } catch (e) {
    if (run !== me) return;
    console.error(e);
    stop();
    show('aovivo');
    message(e instanceof CameraError ? e.message : 'Não consegui carregar o modelo. Verifique a internet e tente de novo.', 'corrigir');
    run = me; me.failed = true;
  }
}

async function openLens(me) {
  const cam = await openCamera(video, settings.camera, settings.lenses[settings.camera]);
  if (run !== me) return;
  me.cam = cam;
  const zoom = cam.zoom ? ` · ${cam.zoom.toFixed(1).replace('.', ',')}x` : '';
  $('lente').textContent = `Trocar lente (${cam.index + 1} de ${cam.lenses.length}${zoom})`;
  $('lente').hidden = cam.lenses.length < 2;
}
/** Passa para a próxima lente do mesmo lado e recomeça o posicionamento. A escolha fica guardada. */
$('lente').onclick = async () => {
  const me = run;
  if (!me?.startedAt || me.switching) return;
  me.switching = true;
  const { lenses, index } = me.cam;
  settings.lenses[settings.camera] = lenses[(index + 1) % lenses.length];
  save();
  closeSource(video);
  try {
    await openLens(me);
    if (run !== me) return closeSource(video);
    Object.assign(me, { armed: false, startedAt: performance.now(), shownLeft: null, hint: null, session: me.guide ? IDLE : new Session(exercise, limits, settings) });
  } catch (e) { if (run === me) { stop(); run = me; me.failed = true; message(e.message, 'corrigir'); } } finally { me.switching = false; }
};

function fitStage() {
  const { videoWidth: w, videoHeight: h } = video;
  if (!w || (canvas.width === w && canvas.height === h)) return;
  canvas.width = w; canvas.height = h;
  $('moldura').style.setProperty('--ar', w / h);
}

function schedule(me) {
  const next = (now, meta) => {
    if (run !== me) return;
    try { frame(me, meta); } catch (e) { fail(e); return; }
    schedule(me);
  };
  if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(next);
  else requestAnimationFrame((n) => next(n, { mediaTime: video.currentTime }));
}

function fail(e) {
  console.error(e);
  finish();
  if (settings.delegate === 'GPU') { settings.delegate = 'CPU'; $('op-cpu').checked = true; save(); }
  $('resumo-texto').textContent = 'A detecção falhou no meio da série. Troquei para CPU; tente de novo.';
}

function frame(me, meta) {
  if (me.switching) return;
  fitStage(); // o celular pode ser girado durante a série
  const now = performance.now();
  const t = me.file ? meta.mediaTime : now / 1000;
  if (me.lastT !== undefined && t <= me.lastT) return;
  if (me.lastT !== undefined) {
    const f = 1 / (t - me.lastT);
    me.fps = me.fps === null ? f : me.fps * 0.9 + f * 0.1;
  }
  me.lastT = t;
  me.frames++;

  const lm = me.detect(me.pose, video);
  const aspect = video.videoWidth / video.videoHeight;
  let events = [];
  if (!me.guide) events = me.session.push(t, lm, aspect);
  else if (me.armed) { events = me.guide.push(t, lm, aspect); me.session = me.guide.active ?? IDLE; }
  const s = me.session, f = s.frame;
  // Antes da série, o enquadramento é o do exercício que vem primeiro.
  const front = (me.armed ? exercise : me.steps ? exerciseFor(me.steps[0].machine) : exercise)?.view === 'frente';
  if (f.reason === 'foraQuadro') f.hint = framingHint(lm, aspect, front);
  if (!me.armed) position(me, now, framingHint(lm, aspect, front));
  else if (me.guide) guided(me, t, events, now);
  else {
    events.forEach(handle);
    if (me.fps < 8 && me.frames > 30 && now > (me.slowUntil ?? 0)) { message(REASONS.lento.screen, 'atencao'); say(REASONS.lento.voice); me.slowUntil = now + 20000; }
    if (f.reason && s.warned && now > (me.nag ?? Infinity)) { say(blindText(f, true)); me.nag = now + 8000; }
    const phase = s.reps.length || s.phase !== 'topo' ? phaseText(s.phase) : 'Pode começar';
    if ($('fase').textContent !== phase) $('fase').textContent = phase;
    if (s.hold) setText('contagem', String(Math.floor(s.hold.good + s.hold.fix)));
    setBlind(s.warned);
    if (s.warned) message(blindText(f), 'atencao');
    log(me, t, f);
  }
  if (run !== me) return; // o treino acabou neste quadro
  gauge(f.ok && s.state === 'ativo' ? exercise.progress?.(f.m, limits) ?? 0 : 0);
  const mirrored = !!me.cam?.front;
  $('moldura').classList.toggle('espelho', mirrored);
  draw(canvas, f, { minVisibility: settings.minVisibility, mirrored, angles: diag.open, arm: !!exercise.points?.includes('elbow') });
  if (diag.open) diag.live({ session: s, fps: me.fps, delegate: me.pose.delegate, tilt });
}

/* ---------- Treino do dia ---------- */
const describe = (step) => [nameOf(step.machine), sideText(step)].filter(Boolean).join(', ');
const setText = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };

/** Um quadro do treino guiado: as falas de um mesmo quadro saem juntas, para uma não cortar a outra. */
function guided(me, t, events, now) {
  const g = me.guide, speech = [];
  for (const e of events) {
    if (GUIDE_EVENTS[e.type]) GUIDE_EVENTS[e.type](e, speech, me);
    else if (e.type === 'repeticao' && events.some((x) => x.type === 'serie')) { /* a série acabou: fala só o resumo */ }
    else if (e.type === 'pronto' && g.step.secs) { /* 'valendo' já avisa */ }
    else handle(e);
  }
  if (speech.length) say(speech.join(' '));
  if (g.phase === 'fim') { finish(); return; }

  const left = g.left(t), step = g.step, resting = g.phase === 'descanso';
  if (left !== null && left !== me.shownLeft) {
    me.shownLeft = left;
  }
  setText('contagem', left !== null ? String(left) : step.reps && me.session !== IDLE ? String(me.session.reps.length) : step.reps ? '…' : String(step.secs));
  const sets = step.total > 1 ? `série ${step.set} de ${step.total}` : '';
  setText('fase', resting ? 'Descanso' : [describe(step), sets, step.reps ? `${step.reps} repetições` : ''].filter(Boolean).join(' · '));
  setText('depois', resting ? '' : g.next ? `Depois: ${describe(g.next)}` : 'Última série');
  const s = me.session;
  setBlind(s.warned);
  if (s.warned) message(blindText(s.frame), 'atencao');
  if (s !== IDLE) log(me, t, s.frame);
}
/** Ao passar de um exercício filmado de lado para um de frente, ou o contrário, avisa para virar. */
function turnTo(steps, index) {
  const view = (s) => { const ex = exerciseFor(s.machine); return ex && (['frente', 'deitado'].includes(ex.view) ? 'frente' : 'lado'); };
  const now = view(steps[index]);
  if (!now || steps[index - 1]?.machine === steps[index].machine) return null;
  const before = steps.slice(0, index).map(view).filter(Boolean).at(-1) ?? 'lado';
  return now === before ? null : now === 'frente' ? 'Fique de frente para o celular.' : 'Fique de lado para o celular.';
}
const GUIDE_EVENTS = {
  agora({ step }, speech, me) {
    gauge(0);
    $('criterios').replaceChildren();
    message(describe(step), 'ok');
    // A máquina já conta e marca as pausas: a voz só diz o que muda.
    const before = me.guide.steps[me.guide.index - 1];
    if (before?.machine !== step.machine) speech.push(`Agora, ${nameOf(step.machine)}.`);
    const turn = turnTo(me.guide.steps, me.guide.index);
    if (turn) { speech.push(turn); message(`${describe(step)}. ${turn}`, 'ok'); }

  },
  esperaSinal(e, speech, me) {
    message('Levante um braço por 2 s quando terminar');
    const { set, side } = me.guide.step;
    if (set === 1 && side < 2) speech.push('Quando terminar, levante um braço.');
  },
  valendo() { message('Valendo', 'ok'); },
  serie({ step, reps, hold }, speech, me) {
    // Exercício completo: fica marcado mesmo que o treino seja interrompido depois.
    if (me.guide.steps[me.guide.index + 1]?.item !== step.item) markDone(step.item);
    const cue = hold ? hold.cue : topCue(reps ?? []);
    if (hold) speech.push(holdText(step.secs, hold));
    if (cue) speech.push(`Na próxima: ${cue}`);
    $('criterios').replaceChildren();
  },
  descanso({ next }, speech, me) {
    message(`Depois: ${describe(next)}`, 'ok');
    if (next.machine !== me.guide.step.machine) speech.push(`Depois, ${nameOf(next.machine)}.`);
  },
  fim(e, speech) { speech.push('Treino concluído. Parabéns!'); },
};
/** Do tempo da série, quanto foi visto com boa postura. */
function holdText(secs, { good, fix }) {
  if (good + fix < 1) return 'Não consegui avaliar a postura.';
  const blind = Math.round(secs - good - fix);
  return `Postura boa em ${Math.min(secs, Math.round(good))} de ${secs} segundos.${blind >= 3 ? ` ${blind} não foram vistos.` : ''}`;
}
/** Correção mais repetida numa lista de repetições. */
function topCue(reps) {
  const n = {};
  for (const r of reps) if (r.cue) n[r.cue] = (n[r.cue] ?? 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
$('proximo').onclick = () => {
  const me = run;
  if (!me?.guide || !me.armed) return;
  const events = me.guide.skip();
  me.session = me.guide.active ?? IDLE;
  if (events.length) guided(me, me.lastT, events, performance.now());
};

/** Antes da série: conta o tempo escolhido e, enquanto isso, ajuda a enquadrar o corpo. */
function position(me, now, hint) {
  const elapsed = (now - me.startedAt) / 1000;
  const left = Math.ceil(me.countdown - elapsed);
  if (hint?.id !== me.hint?.id) { me.hint = hint; me.hintSince = now; }
  // Fala só o que se mantém, e no máximo a cada 6 s; no começo a pessoa ainda está caminhando.
  if (hint && elapsed > 3 && now - me.hintSince > 1000 && now > (me.hintNag ?? 0)) { say(hint.voice); me.hintNag = now + 6000; }
  const f = me.session.frame;
  if (hint) message(hint.screen, 'atencao');
  else if (f.reason && f.reason !== (exercise.startReason ?? 'fiqueEmPe')) message(blindText(f), 'atencao');
  else message('Enquadrado', 'ok');
  if (left > 0) {
    if (left === me.shownLeft) return;
    me.shownLeft = left;
    $('contagem').textContent = left;
    if (left <= 3 && !hint) say(String(left));
    return;
  }
  // Acabou o tempo, mas o corpo não cabe: espera. Desiste após 30 s para não prender quem o modelo não vê bem.
  if ((hint || now - me.hintSince < 500) && left > -30) { $('contagem').textContent = '…'; return; }
  // Começa do zero: o que aconteceu enquanto a pessoa se posicionava não conta.
  me.armed = true;
  me.shownLeft = null;
  if (me.guide) { $('lente').hidden = true; return; }
  me.session = new Session(exercise, limits, settings);
  $('contagem').textContent = '0';
  message(startHint());
  if (tilt.roll > 4 || tilt.pitch > 15) say(tilt.roll > 4 ? 'O celular está torto para o lado. Os ângulos podem sair errados.' : 'O celular está muito inclinado. Os ângulos podem sair errados.');
}

function blindText(f, spoken = false) {
  const r = f.hint ?? REASONS[f.reason];
  if (f.hint || !f.hidden?.length || f.reason !== 'pontosOcultos') return spoken ? r.voice : r.screen;
  const list = f.hidden.join(', ');
  return spoken ? `Não vejo bem: ${list}.` : `Não vejo bem: ${list}`;
}

const handle = (e) => ({
  pronto() { message('Pode começar', 'ok'); say(run.session.reps.length ? 'Pode continuar.' : 'Pode começar.'); },
  amplitude() { ping(); },
  semVisao() {
    // O motivo pode oscilar; a voz avisa no máximo a cada 8 s, a tela sempre.
    const now = performance.now();
    if (now < (run.nag ?? 0)) return;
    say(blindText(run.session.frame, true));
    run.nag = now + 8000;
  },
  visaoVoltou() {
    if (run.session.state === 'ativo') message('Vejo você de novo', 'ok');
    else message(startHint());
  },
  recalibrar() {},
  postura({ status, cue, checks }) {
    message(cue ?? 'Isso, mantenha', status);
    showChecks(checks);
    say(cue ?? 'Isso, mantenha.');
  },
  repeticao({ rep }) {
    $('lente').hidden = true; // trocar agora perderia a série
    $('contagem').textContent = rep.number;
    const text = { boa: 'Boa!', atencao: 'No limite', corrigir: rep.cue, naoAvaliada: `Não avaliada: ${rep.problem}` }[rep.verdict];
    message(text, rep.verdict);
    showChecks(rep.checks);
    const spoken = { boa: 'Boa.', atencao: '', corrigir: rep.cue, naoAvaliada: 'Não consegui avaliar.' }[rep.verdict];
    say(`${settings.countAloud && !run.guide ? `${rep.number}. ` : ''}${spoken}`.trim());
  },
})[e.type](e);

function showChecks(checks) {
  $('criterios').replaceChildren(...checks.map((c) => {
    const li = el('li', { textContent: `${c.label} ${c.status === 'na' ? 'não avaliado' : fmt(c.value, c.unit)}` });
    li.dataset.status = c.status;
    return li;
  }));
}
const setBlind = (on) => $('aovivo').classList.toggle('cego', on);
function gauge(v) {
  const p = Math.min(1, Math.max(0, v));
  $('medidor').firstElementChild.style.transform = `scaleX(${p})`;
  $('medidor').classList.toggle('cheio', p >= 1);
}

const COLS = ['abdL', 'abdR', 'kneeFlexion', 'hipFlexion', 'trunk', 'tibia', 'thigh', 'heelRise', 'elbowFlexion', 'shoulderFlexion'];
function log(me, t, f) {
  if (me.log.length < 60000) me.log.push([t, f.ok ? '' : f.reason, me.session.phase, me.session.reps.length, ...COLS.map((c) => f.m?.[c] ?? null)]);
}

function stop(keepTalking = false) {
  closeSource(video);
  keepAwake(false);
  if (!keepTalking) hush();
  run = null;
}
function finish() {
  if (!run) return;
  const me = run;
  if (me.failed || !me.armed) { stop(); show('inicio'); renderDay(); return; }
  last = { exercise, reps: me.session.reps, hold: me.guide ? null : me.session.hold, log: me.log, results: me.guide?.results ?? null };
  const ended = me.guide?.phase === 'fim';
  stop(ended); // no fim do treino, deixa terminar a última frase
  $('exportar').disabled = !me.log.length;
  renderSummary();
  diag.close();
  show('resumo');
}
$('comecar').onclick = () => start();
$('comecar-treino').onclick = () => { const steps = pendingSteps(); if (steps.length) start(null, steps); };
$('repetir').onclick = () => (last.results ? $('voltar').click() : start());
$('terminar').onclick = finish;
$('voltar').onclick = () => { show('inicio'); renderDay(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && run && !run.failed) keepAwake(true); });

/* ---------- Resumo ---------- */
function renderSummary() {
  $('repetir').textContent = last.results ? 'Voltar ao treino' : 'Nova série';
  $('voltar').hidden = !!last.results;
  if (last.results) return renderWorkout(last.results);
  const { reps, hold, exercise: ex } = last;
  if (hold) {
    const total = Math.round(hold.good + hold.fix);
    $('resumo-titulo').textContent = `${total} s vistos`;
    $('resumo-texto').textContent = total ? `${ex.name}: ${holdText(total, hold)}${hold.cue ? ` Foco da próxima: ${hold.cue}` : ''}`
      : 'Não vi a posição. Confira a câmera e veja os ângulos no diagnóstico.';
    $('descartar').hidden = true;
    $('resumo-tabela').replaceChildren();
    return;
  }
  const count = (v) => reps.filter((r) => r.verdict === v).length;
  $('resumo-titulo').textContent = `${reps.length} ${reps.length === 1 ? 'repetição' : 'repetições'}`;
  const parts = [[count('boa'), 'boa', 'boas'], [count('atencao'), 'no limite'], [count('corrigir'), 'a corrigir'], [count('naoAvaliada'), 'não avaliada', 'não avaliadas']];
  const top = topCue(reps);
  $('resumo-texto').textContent = reps.length
    ? `${ex.name}: ${parts.filter(([n]) => n).map(([n, one, many = one]) => `${n} ${n === 1 ? one : many}`).join(', ')}.${top ? ` Foco da próxima série: ${top}` : ''}`
    : 'Não contei nenhuma repetição. Confira a posição da câmera e veja os ângulos no diagnóstico.';
  $('descartar').hidden = !reps.length;
  const row = (tag, cells) => el('tr', {}, ...cells.map(([text, status]) => { const c = el(tag, { textContent: text }); if (status) c.dataset.status = status; return c; }));
  $('resumo-tabela').replaceChildren(...(reps.length ? [
    el('thead', {}, row('th', [['Nº'], ['Resultado'], ...ex.checks.map((c) => [c.label]), [phaseWords(ex).join(' / pausa / ').replace(/^./, (c) => c.toUpperCase())]])),
    el('tbody', {}, ...reps.map((r) => row('td', [
      [r.number], [VERDICT[r.verdict], r.verdict],
      ...r.checks.map((c) => [c.status === 'na' ? 'não visto' : fmt(c.value, c.unit), c.status]),
      [r.verdict === 'naoAvaliada' ? '–' : ['descent', 'pause', 'ascent'].map((k) => fmt(r.tempo[k], 's')).join(' / ')],
    ]))),
  ] : []));
}
function renderWorkout(results) {
  $('resumo-titulo').textContent = `${results.length} ${results.length === 1 ? 'série' : 'séries'}`;
  const cue = topCue(results.flatMap((r) => (r.hold ? [r.hold] : r.reps ?? [])));
  $('resumo-texto').textContent = cue ? `Correção que mais apareceu: ${cue}` 
    : results.some((r) => r.hold ? r.hold.good + r.hold.fix >= 1 : r.reps?.some((x) => x.verdict !== 'naoAvaliada')) ? 'Nenhuma correção nas séries avaliadas.' : 'A câmera não avaliou nenhuma série.';
  $('descartar').hidden = true;
  const line = ({ step, reps, hold }) => {
    if (hold) return [describe(step), `${step.secs} s`, holdText(step.secs, hold), hold.cue ?? ''];
    const count = (v) => reps.filter((r) => r.verdict === v).length;
    const good = reps && count('boa') + count('atencao'), fix = reps && count('corrigir'), blind = reps && count('naoAvaliada');
    return [describe(step), step.reps ? `${reps ? `${reps.length} de ` : ''}${step.reps}` : `${step.secs} s${reps ? `, ${reps.length} rep.` : ''}`,
      !reps ? 'sem câmera' : [good && `${good} boas`, fix && `${fix} a corrigir`, blind && `${blind} não avaliadas`].filter(Boolean).join(', ') || 'nada contado', topCue(reps ?? []) ?? ''];
  };
  $('resumo-tabela').replaceChildren(
    el('thead', {}, el('tr', {}, ...['Exercício', 'Feito', 'Avaliação', 'Correção'].map((t) => el('th', { textContent: t })))),
    el('tbody', {}, ...results.map((r) => el('tr', {}, ...line(r).map((t) => el('td', { textContent: t }))))));
}
$('descartar').onclick = () => { last.reps.pop(); renderSummary(); };

/* ---------- Diagnóstico ---------- */
const diag = initDiagnostics({
  exercise: () => exercise,
  limits: () => limits,
  // O objeto é o mesmo que a série em andamento usa: o ajuste vale na hora.
  limitsReset: () => Object.assign(limits, limitsFor(exercise)),
});
$('abrir-video').onclick = () => $('arquivo').click();
$('arquivo').onchange = () => {
  const [file] = $('arquivo').files;
  $('arquivo').value = '';
  if (!file) return;
  if (run) stop();
  start(file);
};
$('exportar').onclick = () => {
  const num = (v) => (typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : v ?? '');
  const head = ['tempo_s', 'problema', 'fase', 'repeticoes', 'braco_esq', 'braco_dir', 'joelho', 'quadril', 'tronco', 'canela', 'coxa', 'calcanhar', 'cotovelo', 'braco'];
  const t0 = last.log[0][0];
  const csv = [head, ...last.log.map(([t, ...r]) => [t - t0, ...r])].map((r) => r.map(num).join(';')).join('\n');
  const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv' })), download: `${last.exercise.id}.csv` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

/* ---------- Offline ---------- */
async function cacheLoaded() {
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.ready;
  const urls = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(location.origin));
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = ({ data }) => { $('offline').textContent = data ? 'Pronto para usar sem internet.' : ''; };
  // Inclui sempre o modelo escolhido, para a primeira série já funcionar offline.
  const extra = ['./', 'js/pose.js', 'vendor/mediapipe/vision_bundle.mjs', 'vendor/mediapipe/wasm/vision_wasm_internal.js',
    'vendor/mediapipe/wasm/vision_wasm_internal.wasm', `models/pose_landmarker_${settings.model}.task`].map((u) => new URL(u, document.baseURI).href);
  reg.active.postMessage({ cache: [...new Set([...urls, ...extra])] }, [port2]);
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(cacheLoaded).catch((e) => console.warn('Sem modo offline', e));
}

renderHome();
diag.refresh();
initDay();
