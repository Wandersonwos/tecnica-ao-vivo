import { settings, save, setLimit, resetLimits } from './settings.js';
import { REASONS } from './core/quality.js';
import { fmt } from './format.js';

const $ = (id) => document.getElementById(id);
const GENERAL = {
  minVisibility: { label: 'Visibilidade mínima dos pontos', unit: 'fração', min: 0.3, max: 0.95, step: 0.05, why: 'Mais alto: mais avisos de "não vejo". Mais baixo: aceita pontos duvidosos.' },
  lengthTolerance: { label: 'Variação aceita no tamanho dos segmentos', unit: 'fração', min: 0.1, max: 0.5, step: 0.01, why: 'Osso não muda de tamanho. Se mudar mais que isto na imagem, o ponto está errado. A coxa tem 8% a mais.' },
  marginDeg: { label: 'Margem de erro dos ângulos', unit: '°', min: 0, max: 12, step: 1, why: 'Estudos do MediaPipe mostram erros de cerca de 5 a 11°. Dentro da margem o app diz "no limite".' },
  marginSec: { label: 'Margem de erro do tempo', unit: 's', min: 0, max: 1, step: 0.1, why: 'Folga para o ritmo.' },
};
const VALUES = [
  ['kneeFlexion', 'Joelho'], ['hipFlexion', 'Quadril'], ['trunk', 'Tronco'],
  ['tibia', 'Canela'], ['thigh', 'Coxa'], ['heelRise', 'Calcanhar'],
  ['elbowFlexion', 'Cotovelo'], ['shoulderFlexion', 'Braço'],
  ['abdL', 'Abertura esq.'], ['abdR', 'Abertura dir.'],
];
const POINTS = [['shoulder', 'Vê ombro'], ['elbow', 'Vê cotovelo'], ['wrist', 'Vê punho'], ['hip', 'Vê quadril'], ['knee', 'Vê joelho'], ['ankle', 'Vê tornozelo'], ['heel', 'Vê calcanhar'], ['toe', 'Vê ponta do pé']];

function slider(id, spec, value, onInput) {
  const box = document.createElement('div');
  box.className = 'limite';
  const label = Object.assign(document.createElement('label'), { htmlFor: id, textContent: spec.label });
  const out = document.createElement('output');
  const input = Object.assign(document.createElement('input'), { type: 'range', id, min: spec.min, max: spec.max, step: spec.step });
  input.value = value;
  const show = () => { out.textContent = fmt(Number(input.value), spec.unit); };
  input.oninput = () => { show(); onInput(Number(input.value)); };
  show();
  label.append(out);
  box.append(label, input, Object.assign(document.createElement('p'), { textContent: spec.why }));
  return box;
}

export function initDiagnostics({ exercise, limits, limitsReset }) {
  const panel = $('diag');
  const cells = {};
  for (const [key, name] of [...VALUES, ...POINTS]) {
    const row = document.createElement('div');
    cells[key] = document.createElement('dd');
    cells[key].textContent = '–';
    row.append(Object.assign(document.createElement('dt'), { textContent: name }), cells[key]);
    $('diag-valores').append(row);
  }

  function refresh() {
    const ex = exercise(), L = limits();
    $('diag-ex').textContent = ex.short.toLowerCase();
    $('diag-limites').replaceChildren(...Object.entries(ex.limits).map(([k, spec]) =>
      slider(`lim-${k}`, spec, L[k], (v) => { L[k] = v; setLimit(ex, k, v); })));
    $('diag-geral').replaceChildren(...Object.entries(GENERAL).map(([k, spec]) =>
      slider(`geral-${k}`, spec, settings[k], (v) => { settings[k] = v; save(); })));
    $('diag-estado').textContent = 'Os ângulos aparecem durante a série.';
  }

  for (const b of document.querySelectorAll('[data-diag]')) b.onclick = () => { panel.hidden = !panel.hidden; };
  $('diag-fechar').onclick = () => { panel.hidden = true; };
  $('restaurar').onclick = () => { resetLimits(exercise()); limitsReset(); refresh(); };

  let shownAt = 0;
  return {
    get open() { return !panel.hidden; },
    close() { panel.hidden = true; },
    refresh,
    live({ session, fps, delegate, tilt }) {
      const now = performance.now();
      if (now - shownAt < 120) return;
      shownAt = now;
      const f = session.frame;
      for (const [k] of VALUES) cells[k].textContent = fmt(f.m?.[k], '°');
      for (const [k] of POINTS) cells[k].textContent = f.points ? fmt(f.points[k].v, 'fração') : '–';
      const level = tilt.roll === null ? '' : ` · celular torto ${fmt(tilt.roll, '°')}, inclinado ${fmt(tilt.pitch, '°')}`;
      $('diag-estado').textContent = `${f.ok ? 'Imagem confiável' : REASONS[f.reason].screen} · ${session.phase} · ${fmt(fps ?? 0, '')} imagens/s · ${delegate}${level}`;
    },
  };
}
