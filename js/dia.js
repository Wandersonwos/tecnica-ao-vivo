// Tela inicial: o treino do dia, na ordem da máquina. Tudo fica no localStorage deste aparelho.
import { settings, save } from './settings.js';
import { decode, itemsOf, stepsOf, pick } from './core/treino.js';
import { exerciseFor, nameOf } from './nomes.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const isoToday = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
const human = (iso) => new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${iso}T12:00`));

export const amount = (step) => (step.reps ? `${step.reps} repetições` : `${step.secs} segundos`);
export const sideText = (step) => (step.side ? `lado ${step.side} de 2` : '');
const groupsText = (item) => item.groups.map(([n, kind, q]) => `${n} × ${q}${kind === 's' ? ' s' : ''}`).join(' + ') + (item.each ? ', cada lado' : '');

let chosen = null;   // treino escolhido à mão, em vez do agendado
let selected = null; // exercício tocado na lista

const data = () => settings.treinos[settings.profile] ?? null;

function current() {
  const d = data();
  if (!d) return null;
  const today = isoToday();
  const auto = pick(d, today);
  const w = chosen ?? auto?.w ?? 0;
  // Pular, reordenar e onde parou valem para este treino, neste dia.
  const key = [settings.profile, today, d.w[w][0]].join('|');
  const items = itemsOf(d, w);
  if (settings.dia?.key !== key || settings.dia.order.length !== items.length) settings.dia = { key, order: items.map((_, i) => i), skip: [], done: [] };
  return { d, w, auto, items, day: settings.dia, name: d.w[w][0] };
}

/** Próximo exercício a fazer: o primeiro que não foi feito nem pulado. */
const nextItem = ({ day }) => day.order.find((i) => !day.done.includes(i) && !day.skip.includes(i)) ?? null;

/** Séries que faltam, para o guia. */
export function pendingSteps() {
  const c = current();
  if (!c) return [];
  return stepsOf(c.items, c.day.order.filter((i) => !c.day.done.includes(i) && !c.day.skip.includes(i)));
}
export function markDone(item) {
  if (settings.dia && !settings.dia.done.includes(item)) { settings.dia.done.push(item); save(); }
}

function change(fn) { fn(); save(); renderDay(); }

function row(c, i, next) {
  const item = c.items[i], { day } = c;
  const done = day.done.includes(i), skipped = day.skip.includes(i);
  const state = done ? 'feito' : skipped ? 'pulado' : i === next ? 'agora' : '';
  const seen = !!exerciseFor(item.machine);
  const main = el('button', { type: 'button', className: 'item' },
    el('span', {}, nameOf(item.machine), el('small', { textContent: groupsText(item) })),
    el('em', { textContent: state || (seen ? 'com câmera' : ''), className: state ? '' : 'camera' }));
  main.setAttribute('aria-expanded', String(selected === i));
  main.onclick = () => { selected = selected === i ? null : i; renderDay(i); };
  const li = el('li', {}, main);
  li.dataset.state = state;
  if (i === next) li.setAttribute('aria-current', 'step');
  if (selected === i) {
    const at = day.order.indexOf(i);
    const act = (textContent, onclick, disabled = false) => el('button', { type: 'button', className: 'quiet', textContent, onclick, disabled });
    const move = (by) => () => change(() => { day.order.splice(at, 1); day.order.splice(at + by, 0, i); });
    li.append(el('div', { className: 'item-acoes' },
      act('Começar daqui', () => change(() => {
        // Tudo o que vem antes conta como resolvido; daqui para a frente volta a valer.
        day.done = day.done.filter((x) => day.order.indexOf(x) < at);
        day.skip = [...new Set([...day.skip.filter((x) => x !== i), ...day.order.slice(0, at).filter((x) => !day.done.includes(x))])];
        selected = null;
      })),
      act(skipped || done ? 'Fazer' : 'Pular', () => change(() => {
        if (skipped || done) { day.skip = day.skip.filter((x) => x !== i); day.done = day.done.filter((x) => x !== i); } else day.skip.push(i);
        selected = null;
      })),
      act('Subir', move(-1), at === 0), act('Descer', move(1), at === day.order.length - 1)));
  }
  return li;
}

export function renderDay(focus = null) {
  const names = Object.keys(settings.treinos);
  if (!settings.treinos[settings.profile]) settings.profile = names[0] ?? null;
  $('dia').hidden = !names.length;
  $('avulso').open = !names.length || $('avulso').open;
  if (!names.length) return;

  $('perfis').hidden = names.length < 2;
  $('perfis').replaceChildren(...names.map((n) => {
    const input = el('input', { type: 'radio', name: 'perfil', checked: n === settings.profile });
    input.onchange = () => { chosen = selected = null; settings.profile = n; save(); renderDay(); };
    return el('label', {}, input, n);
  }));

  const c = current();
  const next = nextItem(c);
  $('dia-nome').textContent = c.name;
  $('dia-data').textContent = chosen !== null ? 'Escolhido por você, fora do calendário.'
    : c.auto?.today ? `Hoje, ${human(c.auto.date)}`
      : c.auto ? `Hoje não há treino marcado. Este é o próximo: ${human(c.auto.date)}.`
        : 'O calendário importado acabou. Importe um link novo ou escolha um treino.';
  $('outro-treino').replaceChildren(...c.d.w.map(([n], i) => el('option', { value: i, textContent: n, selected: i === c.w })));
  $('lista-dia').replaceChildren(...c.day.order.map((i) => row(c, i, next)));
  if (focus !== null) $('lista-dia').children[c.day.order.indexOf(focus)]?.querySelector('button').focus();
  const started = c.day.done.length > 0;
  $('comecar-treino').hidden = next === null;
  $('comecar-treino').textContent = started ? 'Continuar treino' : 'Começar treino';
  $('dia-fim').hidden = next !== null;
  $('importado').textContent = `Treinos importados em ${new Date(c.d.at).toLocaleDateString('pt-BR')}.`;
}

async function importLink(link) {
  const out = $('importar-aviso');
  try {
    const d = await decode(link);
    settings.treinos[d.p] = { ...d, at: Date.now() };
    settings.profile = d.p;
    settings.dia = null;
    chosen = selected = null;
    save();
    renderDay();
    $('avulso').open = false;
    $('importar').open = true;
    out.textContent = `Pronto: ${d.w.length} treinos de ${d.p}, ${d.d.length} datas.`;
    $('importar-link').value = '';
  } catch (e) {
    console.warn(e);
    $('importar').open = true;
    out.textContent = 'Não consegui ler este link. Copie-o inteiro e tente de novo.';
  }
}

function fromAddress() {
  if (!location.hash.startsWith('#t=')) return;
  const link = location.hash;
  history.replaceState(null, '', location.pathname + location.search); // o treino não fica no histórico
  importLink(link);
}

export function initDay() {
  $('outro-treino').onchange = (e) => { chosen = Number(e.target.value); selected = null; renderDay(); };
  $('importar-botao').onclick = () => importLink($('importar-link').value);
  $('recomecar-dia').onclick = () => { settings.dia = null; save(); renderDay(); };
  addEventListener('hashchange', fromAddress);
  renderDay();
  fromAddress();
}
