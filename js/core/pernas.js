// Deitado ou de quatro, de lado, com uma perna de cada vez. O app segue a perna que se move, seja a de cá ou a de lá.
// Ângulos a partir da horizontal, para longe da cabeça: 90 = para cima, 0 = esticada para trás, -90 = para baixo.
import { sidePoints, dist, angleAt, facingProne } from './geometry.js';
import { atMost, atLeast } from './checks.js';

const DEG = 180 / Math.PI;
const FAR_VISIBLE = 0.5; // a perna de lá: 0,1 a 0,5 parada atrás da outra, 0,6 a 0,9 quando se afasta
const APART = 25;        // graus que a perna de lá se afastou mais que a de cá: é ela que se move
const NAMES = { shoulder: 'ombro', hip: 'quadril', knee: 'joelho', ankle: 'tornozelo' };

function leg(p, dir) {
  const up = (a, b) => Math.atan2(a.y - b.y, (a.x - b.x) * dir) * DEG;
  const thigh = dist(p.hip, p.knee);
  return {
    thighUp: up(p.hip, p.knee), legUp: up(p.hip, p.ankle), knee: 180 - angleAt(p.hip, p.knee, p.ankle),
    foot: thigh ? (100 * (p.hip.y - p.ankle.y)) / thigh : null,
  };
}

// Diferença de direção pelo caminho curto: 170 e -170 estão a 20 graus.
// Sem `rest` (ponte), a perna que se move é a mais esticada.
const awayFrom = (rest, l) => rest === null ? 180 - l.knee : Math.abs(((l.thighUp - rest + 540) % 360) - 180);

export function assessLegs(landmarks, { side, aspect, base, minVisibility, lengthTolerance, rest, rigid = ['trunk', 'thigh', 'shank'] }) {
  if (!landmarks) return { ok: false, reason: 'semPessoa', hidden: [] };
  const points = sidePoints(landmarks, side, aspect), far = sidePoints(landmarks, side === 'left' ? 'right' : 'left', aspect);
  const len = { trunk: dist(points.shoulder, points.hip), thigh: dist(points.hip, points.knee), shank: dist(points.knee, points.ankle) };
  const result = (reason, hidden = []) => ({ ok: !reason, reason, hidden, points, far, len });
  const out = (p) => p.x < 0.005 * aspect || p.x > 0.995 * aspect || p.y < 0.005 || p.y > 0.995;
  const names = Object.keys(NAMES);

  const outside = names.filter((n) => out(points[n]));
  if (outside.length) return result('foraQuadro', outside.map((n) => NAMES[n]));
  const hidden = names.filter((n) => points[n].v < minVisibility);
  if (hidden.length) return result('pontosOcultos', hidden.map((n) => NAMES[n]));
  if (len.trunk + len.thigh + len.shank < 0.3) return result('longe');
  if (Math.max(dist(points.shoulder, far.shoulder), dist(points.hip, far.hip)) / (base?.len.trunk ?? len.trunk) > 0.45) return result('naoLateral');
  if (base && rigid.some((k) => Math.abs(len[k] / base.len[k] - 1) > lengthTolerance + (k === 'thigh' ? 0.08 : 0))) return result('incoerente');

  // Perna de lá parada e escondida é o normal, e não faz falta. Se é ela que se move, precisa ser vista.
  const dir = base?.dir ?? facingProne(points);
  if (Math.min(far.knee.v, far.ankle.v) < FAR_VISIBLE) {
    if (awayFrom(rest, leg(far, dir)) - awayFrom(rest, leg(points, dir)) > APART) return result('pontosOcultos', ['a outra perna']);
  } else if (out(far.knee) || out(far.ankle)) return result('foraQuadro', ['a outra perna']);
  return result(null);
}

/** Medidas da perna que mais se afastou de `rest` (coxa parada: 90 deitado, -90 de quatro, null: a mais esticada).
 * tilt: ombros acima do quadril, + ; bend: dobra ombro–quadril–joelho do lado de cá, 0 = em linha, + = quadril caído. */
export function measureLegs(points, far, dir, rest) {
  const near = leg(points, dir), other = leg(far, dir);
  const farSeen = Math.min(far.knee.v, far.ankle.v) >= FAR_VISIBLE;
  const away = (l) => awayFrom(rest, l);
  const m = farSeen && away(other) > away(near) ? other : near;
  const tilt = Math.atan2(points.hip.y - points.shoulder.y, (points.shoulder.x - points.hip.x) * dir) * DEG;
  return { ...m, away: away(m), tilt, bend: near.thighUp + tilt };
}

export const legView = (legRest) => ({
  view: 'pernas', legRest, facing: facingProne, points: ['shoulder', 'hip', 'knee', 'ankle'], startReason: 'posicaoInicial',
  words: ['extensao', 'volta'],
  perCount: 2, // conta cada perna; a máquina pode contar o par
  signal: (m) => m.away,
});

export const slowLimits = {
  voltaMin: {
    label: 'Volta: tempo mínimo do trecho principal', unit: 's', default: 0.4, min: 0.2, max: 3, step: 0.1,
    why: 'As fontes pedem movimento lento e controlado, sem número. O app só aponta quem deixa a perna solta; o valor é escolha deste app.',
  },
};
export const slowCheck = {
  id: 'ritmo', label: 'Volta', unit: 's', cue: 'Volte mais devagar.',
  evaluate: (rep, L, M) => atLeast(rep.ascent, L.voltaMin, M.sec),
};
export const tiltLimit = (value, why) => ({ tronco: { label: 'Tronco: balanço máximo', unit: '°', default: value, min: 4, max: 30, step: 1, why } });
export const tiltCheck = (cue) => ({
  id: 'tronco', label: 'Tronco parado', unit: '°', cue,
  evaluate(rep, L, M) {
    const [from, max, min] = [rep.atRest('tilt'), rep.max('tilt'), rep.min('tilt')];
    return atMost([from, max, min].includes(null) ? null : Math.max(max - from, from - min), L.tronco, M.deg);
  },
});
export const floorSetup = [
  'Celular baixo, na horizontal e exatamente de lado, para caber da cabeça aos pés com a perna esticada.',
  'O lado do corpo perto da câmera precisa aparecer inteiro. Cada perna conta uma repetição.',
];
export { atMost, atLeast };
