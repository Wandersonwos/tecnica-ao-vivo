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

const $ = (id) => document.getElementById(id);
const video = $('video'), canvas = $('desenho');
const VERDICT = { boa: 'Boa', atencao: 'No limite', corrigir: 'Corrigir', naoAvaliada: 'Não avaliada' };
const PHASE = { calibrando: 'Conferindo a posição', topo: 'Pronto', descida: 'Descendo', subida: 'Subindo' };

let exercise = exercises.find((e) => e.id === settings.exercise) ?? exercises[0];
let limits = limitsFor(exercise);
let run = null;   // série em andamento
let last = null;  // última série, para resumo e CSV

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
  $('lista-exercicios').append(el('label', {}, input, ex.name));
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

async function start(file = null) {
  if (run) return;
  unlockSound();
  hush();
  const me = run = { file, frames: 0, fps: null, log: [], countdown: file ? 0 : settings.countdown, armed: false, session: null };
  me.session = new Session(exercise, limits, settings);
  show('aovivo');
  $('contagem').textContent = '0';
  $('criterios').replaceChildren();
  $('fase').textContent = exercise.name;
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
    Object.assign(me, { armed: false, startedAt: performance.now(), shownLeft: null, hint: null, session: new Session(exercise, limits, settings) });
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
  const events = me.session.push(t, lm, video.videoWidth / video.videoHeight);
  const s = me.session, f = s.frame;
  if (f.reason === 'foraQuadro') f.hint = framingHint(lm, video.videoWidth / video.videoHeight);
  if (!me.armed) position(me, now, framingHint(lm, video.videoWidth / video.videoHeight));
  else {
    events.forEach(handle);
    if (me.fps < 8 && me.frames > 30 && now > (me.slowUntil ?? 0)) { message(REASONS.lento.screen, 'atencao'); say(REASONS.lento.voice); me.slowUntil = now + 20000; }
    if (f.reason && s.warned && now > (me.nag ?? Infinity)) { say(blindText(f, true)); me.nag = now + 8000; }
    const phase = s.reps.length || s.phase !== 'topo' ? PHASE[s.phase] : 'Pode começar';
    if ($('fase').textContent !== phase) $('fase').textContent = phase;
    setBlind(s.warned);
    if (s.warned) message(blindText(f), 'atencao');
    log(me, t, f);
  }
  gauge(f.ok && s.state === 'ativo' ? exercise.progress(f.m, limits) : 0);
  const mirrored = !!me.cam?.front;
  $('moldura').classList.toggle('espelho', mirrored);
  draw(canvas, f, { minVisibility: settings.minVisibility, mirrored, angles: diag.open });
  if (diag.open) diag.live({ session: s, fps: me.fps, delegate: me.pose.delegate, tilt });
}

/** Antes da série: conta o tempo escolhido e, enquanto isso, ajuda a enquadrar o corpo. */
function position(me, now, hint) {
  const elapsed = (now - me.startedAt) / 1000;
  const left = Math.ceil(me.countdown - elapsed);
  if (hint?.id !== me.hint?.id) { me.hint = hint; me.hintSince = now; }
  // Fala só o que se mantém, e no máximo a cada 6 s; no começo a pessoa ainda está caminhando.
  if (hint && elapsed > 3 && now - me.hintSince > 1000 && now > (me.hintNag ?? 0)) { say(hint.voice); me.hintNag = now + 6000; }
  const f = me.session.frame;
  if (hint) message(hint.screen, 'atencao');
  else if (f.reason && f.reason !== 'fiqueEmPe') message(blindText(f), 'atencao');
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
  me.session = new Session(exercise, limits, settings);
  $('contagem').textContent = '0';
  message('Fique em pé e parado um instante');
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
    else message('Fique em pé e parado um instante');
  },
  recalibrar() {},
  repeticao({ rep }) {
    $('lente').hidden = true; // trocar agora perderia a série
    $('contagem').textContent = rep.number;
    const text = { boa: 'Boa!', atencao: 'No limite', corrigir: rep.cue, naoAvaliada: `Não avaliada: ${rep.problem}` }[rep.verdict];
    message(text, rep.verdict);
    $('criterios').replaceChildren(...rep.checks.map((c) => {
      const li = el('li', { textContent: `${c.label} ${c.status === 'na' ? 'não avaliado' : fmt(c.value, c.unit)}` });
      li.dataset.status = c.status;
      return li;
    }));
    const spoken = { boa: 'Boa.', atencao: '', corrigir: rep.cue, naoAvaliada: 'Não consegui avaliar.' }[rep.verdict];
    say(`${settings.countAloud ? `${rep.number}. ` : ''}${spoken}`.trim());
  },
})[e.type](e);

const setBlind = (on) => $('aovivo').classList.toggle('cego', on);
function gauge(v) {
  const p = Math.min(1, Math.max(0, v));
  $('medidor').firstElementChild.style.transform = `scaleX(${p})`;
  $('medidor').classList.toggle('cheio', p >= 1);
}

const COLS = ['kneeFlexion', 'hipFlexion', 'trunk', 'tibia', 'thigh', 'heelRise'];
function log(me, t, f) {
  if (me.log.length < 60000) me.log.push([t, f.ok ? '' : f.reason, me.session.phase, me.session.reps.length, ...COLS.map((c) => f.m?.[c] ?? null)]);
}

function stop() {
  closeSource(video);
  keepAwake(false);
  hush();
  run = null;
}
function finish() {
  if (!run) return;
  const me = run;
  if (me.failed || !me.armed) { stop(); show('inicio'); return; }
  last = { exercise, reps: me.session.reps, log: me.log };
  stop();
  $('exportar').disabled = !me.log.length;
  renderSummary();
  diag.close();
  show('resumo');
}
$('comecar').onclick = () => start();
$('repetir').onclick = () => start();
$('terminar').onclick = finish;
$('voltar').onclick = () => show('inicio');
document.addEventListener('visibilitychange', () => { if (!document.hidden && run && !run.failed) keepAwake(true); });

/* ---------- Resumo ---------- */
function renderSummary() {
  const { reps, exercise: ex } = last;
  const count = (v) => reps.filter((r) => r.verdict === v).length;
  $('resumo-titulo').textContent = `${reps.length} ${reps.length === 1 ? 'repetição' : 'repetições'}`;
  const parts = [[count('boa'), 'boa', 'boas'], [count('atencao'), 'no limite'], [count('corrigir'), 'a corrigir'], [count('naoAvaliada'), 'não avaliada', 'não avaliadas']];
  const cues = {};
  for (const r of reps) if (r.cue) cues[r.cue] = (cues[r.cue] ?? 0) + 1;
  const top = Object.entries(cues).sort((a, b) => b[1] - a[1])[0];
  $('resumo-texto').textContent = reps.length
    ? `${ex.name}: ${parts.filter(([n]) => n).map(([n, one, many = one]) => `${n} ${n === 1 ? one : many}`).join(', ')}.${top ? ` Foco da próxima série: ${top[0]}` : ''}`
    : 'Não contei nenhuma repetição. Confira a posição da câmera e veja os ângulos no diagnóstico.';
  $('descartar').hidden = !reps.length;
  const row = (tag, cells) => el('tr', {}, ...cells.map(([text, status]) => { const c = el(tag, { textContent: text }); if (status) c.dataset.status = status; return c; }));
  $('resumo-tabela').replaceChildren(...(reps.length ? [
    el('thead', {}, row('th', [['Nº'], ['Resultado'], ...ex.checks.map((c) => [c.label]), ['Descida / pausa / subida']])),
    el('tbody', {}, ...reps.map((r) => row('td', [
      [r.number], [VERDICT[r.verdict], r.verdict],
      ...r.checks.map((c) => [c.status === 'na' ? 'não visto' : fmt(c.value, c.unit), c.status]),
      [r.verdict === 'naoAvaliada' ? '–' : ['descent', 'pause', 'ascent'].map((k) => fmt(r.tempo[k], 's')).join(' / ')],
    ]))),
  ] : []));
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
  const head = ['tempo_s', 'problema', 'fase', 'repeticoes', 'joelho', 'quadril', 'tronco', 'canela', 'coxa', 'calcanhar'];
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
