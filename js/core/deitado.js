// Deitado de lado ou na prancha lateral, com a frente do corpo (ou as costas) para a câmera: ombros e quadris um sobre o outro.
// `points` traz o lado de cima, `other` o de baixo. Ângulos em relação à linha do tronco, + = para cima.
import { sidePoints, dist, angleAt, facingProne } from './geometry.js';

const NAMES = { shoulder: 'ombro', elbow: 'cotovelo', hip: 'quadril', knee: 'joelho', ankle: 'tornozelo' };
const MIN_WIDTH = 0.35; // ombros, em troncos: menos que isto, o corpo rodou para a frente ou para trás
const MIN_TRUNK = 0.13; // tronco, em alturas da imagem
const DEG = 180 / Math.PI;
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function assessLying(landmarks, { aspect, base, minVisibility, lengthTolerance, points: need, low, rigid = ['trunk'], visibility = {} }) {
  if (!landmarks) return { ok: false, reason: 'semPessoa', hidden: [] };
  const [a, b] = ['left', 'right'].map((s) => sidePoints(landmarks, s, aspect));
  const [points, other] = a.shoulder.y + a.hip.y <= b.shoulder.y + b.hip.y ? [a, b] : [b, a];
  const len = { trunk: dist(mid(points.shoulder, other.shoulder), mid(points.hip, other.hip)), thigh: dist(points.hip, points.knee) };
  const result = (reason, hidden = []) => ({ ok: !reason, reason, hidden, points, other, len });
  const names = (test) => [...new Set([[points, need], [other, low]].flatMap(([p, list]) => list.filter((n) => test(p[n], n)).map((n) => NAMES[n])))];

  const outside = names((p) => p.x < 0.005 * aspect || p.x > 0.995 * aspect || p.y < 0.005 || p.y > 0.995);
  if (outside.length) return result('foraQuadro', outside);
  const hidden = names((p, n) => p.v < Math.min(minVisibility, visibility[n] ?? 1));
  if (hidden.length) return result('pontosOcultos', hidden);
  if (len.trunk < MIN_TRUNK) return result('longe');
  if (dist(points.shoulder, other.shoulder) / (base?.len.trunk ?? len.trunk) < MIN_WIDTH) return result('naoFrontal');
  if (base && rigid.some((k) => Math.abs(len[k] / base.len[k] - 1) > lengthTolerance + (k === 'thigh' ? 0.08 : 0))) return result('incoerente');
  return result(null);
}

/**
 * legUp: perna de cima (quadril–tornozelo); knee: joelho de cima, 0 = esticado; open: joelho de cima acima do de baixo, em % do tronco
 * tilt: tronco em relação ao chão, + = ombros mais altos; sag: dobra ombros–quadril–joelhos, + = quadril caído, - = quadril alto
 * elbowOff: braço de baixo em relação à vertical, 0 = cotovelo embaixo do ombro, 180 = acima dele
 */
export function measureLying(up, low) {
  const s = mid(up.shoulder, low.shoulder), h = mid(up.hip, low.hip), k = mid(up.knee, low.knee);
  const t = Math.hypot(h.x - s.x, h.y - s.y), u = { x: (h.x - s.x) / t, y: (h.y - s.y) / t };
  const n = u.x >= 0 ? { x: u.y, y: -u.x } : { x: -u.y, y: u.x }; // perpendicular ao tronco, para cima na imagem
  const along = (a, b, v) => (b.x - a.x) * v.x + (b.y - a.y) * v.y;
  const rise = (a, b) => Math.atan2(along(a, b, n), along(a, b, u)) * DEG;
  return {
    legUp: rise(up.hip, up.ankle), knee: 180 - angleAt(up.hip, up.knee, up.ankle),
    open: (100 * along(low.knee, up.knee, n)) / t,
    tilt: Math.atan2(h.y - s.y, Math.abs(h.x - s.x)) * DEG,
    sag: rise(h, k),
    elbowOff: Math.atan2(Math.abs(low.elbow.x - low.shoulder.x), low.elbow.y - low.shoulder.y) * DEG,
  };
}

export const lyingView = { view: 'deitado', facing: facingProne, startReason: 'posicaoDeLado' };
export const lyingSetup = [
  'Celular baixo e na horizontal. Fique com a frente do corpo virada para ele: aqui não é de perfil.',
  'Precisam caber a cabeça e os pés, com a perna esticada.',
];
