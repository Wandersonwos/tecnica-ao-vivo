// Tela inicial: quem treina, os treinos das próximas semanas e os exercícios de cada um, na ordem da máquina.
import { settings, save } from './settings.js';
import { itemsOf, stepsOf, upcoming, keyFrom, unlock } from './core/treino.js';
import { exerciseFor, nameOf } from './nomes.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const isoToday = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
const human = (iso) => new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${iso}T12:00`));

export const sideText = (step) => (step.side ? `lado ${step.side} de 2` : '');
const groupsText = (item) => item.groups.map(([n, kind, q]) => `${n} × ${q}${kind === 's' ? ' s' : ''}`).join(' + ') + (item.each ? ', cada lado' : '');

let open = null;     // treino aberto: { date, w }; null = lista de treinos
let selected = null; // exercício tocado na lista

const data = () => settings.treinos[settings.profile] ?? null;
const FRESH = (n) => ({ order: Array.from({ length: n }, (_, i) => i), skip: [], done: [] });

/** Pular, reordenar e onde parou valem para este treino, neste dia. */
const keyOf = (date, w) => [settings.profile, isoToday(), date, data().w[w][0]].join('|');
function progress(date, w, count) {
  const kept = settings.dias[keyOf(date, w)];
  return kept?.order.length === count ? kept : FRESH(count);
}

function current() {
  const d = data();
  if (!d || !open || !d.w[open.w]) return null;
  const items = itemsOf(d, open.w);
  return { d, ...open, items, day: progress(open.date, open.w, items.length), name: d.w[open.w][0] };
}
/** Guarda o andamento e esquece o de outros dias. */
function keep(c) {
  settings.dias = Object.fromEntries(Object.entries(settings.dias).filter(([k]) => k.split('|')[1] === isoToday()));
  settings.dias[keyOf(c.date, c.w)] = c.day;
  save();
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
  const c = current();
  if (c && !c.day.done.includes(item)) { c.day.done.push(item); keep(c); }
}

function change(c, fn) { fn(); keep(c); renderDay(); }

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
    const move = (by) => () => change(c, () => { day.order.splice(at, 1); day.order.splice(at + by, 0, i); });
    li.append(el('div', { className: 'item-acoes' },
      act('Começar daqui', () => change(c, () => {
        // Tudo o que vem antes conta como resolvido; daqui para a frente volta a valer.
        day.done = day.done.filter((x) => day.order.indexOf(x) < at);
        day.skip = [...new Set([...day.skip.filter((x) => x !== i), ...day.order.slice(0, at).filter((x) => !day.done.includes(x))])];
        selected = null;
      })),
      act(skipped || done ? 'Fazer' : 'Pular', () => change(c, () => {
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
  $('cofre').hidden = !!names.length;
  if (!names.length) return;

  $('perfis').hidden = names.length < 2;
  $('perfis').replaceChildren(...names.map((n) => {
    const input = el('input', { type: 'radio', name: 'perfil', checked: n === settings.profile });
    input.onchange = () => { open = selected = null; settings.profile = n; save(); renderDay(); };
    return el('label', {}, input, n);
  }));
  const c = current();
  $('treinos').hidden = !!c;
  $('treino').hidden = !c;
  if (c) renderWorkoutOf(c, focus); else renderList();
}

/** Os treinos das próximas semanas. Sem calendário, todos os que existem. */
function renderList() {
  const d = data(), today = isoToday();
  const dated = upcoming(d, today);
  $('treinos-aviso').textContent = dated.length ? '' : 'O calendário acabou. Peça a atualização dos treinos; enquanto isso, escolha um destes.';
  $('lista-treinos').replaceChildren(...(dated.length ? dated : d.w.map((_, w) => ({ date: null, w }))).map(({ date, w }) => {
    const items = itemsOf(d, w), day = progress(date, w, items.length);
    const left = items.length - new Set([...day.done, ...day.skip]).size;
    const state = !left ? 'feito' : day.done.length ? 'em andamento' : date === today ? 'hoje' : '';
    const b = el('button', { type: 'button', className: 'treino' },
      el('span', {}, d.w[w][0], el('small', { textContent: [date && human(date), `${items.length} exercícios`].filter(Boolean).join(' · ') })),
      el('em', { textContent: state }));
    b.onclick = () => { open = { date, w }; selected = null; renderDay(); scrollTo(0, 0); $('dia-nome').focus(); };
    const li = el('li', {}, b);
    li.dataset.state = state;
    return li;
  }));
  $('atualizado').textContent = `Treinos atualizados em ${human(settings.treinosEm.slice(0, 10))}.`;
}

function renderWorkoutOf(c, focus) {
  const next = nextItem(c);
  $('dia-nome').textContent = c.name;
  $('dia-data').textContent = c.date === isoToday() ? `Hoje, ${human(c.date)}` : c.date ? human(c.date) : '';
  $('lista-dia').replaceChildren(...c.day.order.map((i) => row(c, i, next)));
  if (focus !== null) $('lista-dia').children[c.day.order.indexOf(focus)]?.querySelector('button').focus();
  $('comecar-treino').hidden = next === null;
  $('comecar-treino').textContent = c.day.done.length ? 'Continuar treino' : 'Começar treino';
  $('dia-fim').hidden = next !== null;
}

/* ---------- Treinos cifrados ---------- */
const fetchFile = async () => {
  const res = await fetch('dados/treinos.json');
  if (!res.ok) throw new Error(`dados/treinos.json: ${res.status}`);
  return res.json();
};
function store({ at, t }) {
  settings.treinos = Object.fromEntries(t.map((d) => [d.p, d]));
  settings.treinosEm = at;
  save();
}
/** A cada abertura: se houver treinos novos, entram sozinhos. Sem internet, ficam os que já estão no aparelho. */
async function refresh() {
  if (!settings.chave) return;
  let file;
  try { file = await fetchFile(); } catch (e) { console.warn('Sem treinos novos', e); return; }
  try {
    const content = await unlock(file, settings.chave);
    if (content.at === settings.treinosEm && Object.keys(settings.treinos).length) return;
    const was = open && data()?.w[open.w]?.[0];
    store(content);
    // Os treinos podem ter mudado de lugar na lista.
    if (open) { const w = data()?.w.findIndex(([n]) => n === was) ?? -1; open = w < 0 ? null : { ...open, w }; }
  } catch (e) {
    console.warn(e);
    settings.chave = null; settings.treinos = {}; save(); // o código mudou: pede de novo
  }
  if (document.body.dataset.screen === 'inicio') renderDay();
}
async function enter() {
  const out = $('cofre-aviso'), button = $('cofre-abrir');
  if (!$('cofre-codigo').value.trim()) return;
  button.disabled = true;
  out.textContent = 'Abrindo…';
  try {
    const file = await fetchFile();
    const key = await keyFrom($('cofre-codigo').value, file);
    let content;
    try { content = await unlock(file, key); } catch { out.textContent = 'Código errado. Confira e tente de novo.'; return; }
    settings.chave = key;
    store(content);
    $('cofre-codigo').value = '';
    out.textContent = '';
    renderDay();
  } catch (e) {
    console.warn(e);
    out.textContent = 'Não consegui buscar os treinos. Confira a internet e tente de novo.';
  } finally { button.disabled = false; }
}

export function initDay() {
  if (!settings.chave) settings.treinos = {}; // os que vieram por link, da versão anterior, estavam desatualizados
  $('cofre-abrir').onclick = enter;
  $('cofre-codigo').onkeydown = (e) => { if (e.key === 'Enter') enter(); };
  $('voltar-lista').onclick = () => { open = selected = null; renderDay(); };
  $('recomecar-dia').onclick = () => { const c = current(); c.day = FRESH(c.items.length); keep(c); renderDay(); };
  renderDay();
  refresh();
}
