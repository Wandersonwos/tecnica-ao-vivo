// Preferências e limites, guardados só neste aparelho (localStorage).
const KEY = 'tecnica-ao-vivo';

const defaults = {
  camera: 'user', lenses: {}, voice: true, countAloud: true, countdown: 10, model: 'full', delegate: 'GPU',
  minVisibility: 0.6, lengthTolerance: 0.27, marginDeg: 5, marginSec: 0.2,
  limits: {},
  treinos: {}, treinosEm: null, chave: null, profile: null, dias: {}, // treinos já abertos, chave deles, perfil em uso e andamento do dia
};

export const defaultLimits = (ex) =>
  Object.fromEntries(Object.entries(ex.limits).map(([k, v]) => [k, v.default]));

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

export const settings = { ...defaults, ...(typeof localStorage === 'undefined' ? {} : read()) };

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* sem espaço ou bloqueado: segue sem guardar */ }
}

/** Limites em vigor: só os valores ajustados ficam guardados, o resto vem do módulo. */
export const limitsFor = (ex) => {
  const out = defaultLimits(ex);
  for (const [k, v] of Object.entries(settings.limits[ex.id] ?? {})) if (k in out && Number.isFinite(v)) out[k] = v;
  return out;
};
export function setLimit(ex, key, value) {
  (settings.limits[ex.id] ??= {})[key] = value;
  save();
}
export function resetLimits(ex) {
  delete settings.limits[ex.id];
  for (const k of ['minVisibility', 'lengthTolerance', 'marginDeg', 'marginSec']) settings[k] = defaults[k];
  save();
}
