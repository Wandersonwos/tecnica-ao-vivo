// Vista de frente (ou de costas) para a câmera: os dois braços ao mesmo tempo. Só exige ombros, cotovelos e quadris;
// pernas, pés e mãos podem ficar fora da imagem, porque de braços abertos e perto do celular não cabe tudo.
import { sidePoints, dist } from './geometry.js';

const NEEDED = { shoulder: 'ombro', elbow: 'cotovelo', hip: 'quadril' };
const SIDES = ['left', 'right'];
const MIN_WIDTH = 0.4;  // ombros, em troncos: menos que isto, a pessoa está de lado
const MIN_TRUNK = 0.13; // tronco, em alturas da imagem
const DEG = 180 / Math.PI;

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Como `assess`, para os dois lados. `points` traz o lado esquerdo, `other` o direito. */
export function assessFront(landmarks, { aspect, base, minVisibility, lengthTolerance }) {
  if (!landmarks) return { ok: false, reason: 'semPessoa', hidden: [] };
  const [points, other] = SIDES.map((s) => sidePoints(landmarks, s, aspect));
  const len = {
    trunk: dist(mid(points.shoulder, other.shoulder), mid(points.hip, other.hip)),
    armL: dist(points.shoulder, points.elbow), armR: dist(other.shoulder, other.elbow),
  };
  const result = (reason, hidden = []) => ({ ok: !reason, reason, hidden, points, other, len });
  const names = (test) => [...new Set(Object.keys(NEEDED).filter((n) => [points, other].some((p) => test(p[n]))).map((n) => NEEDED[n]))];

  const outside = names((p) => p.x < 0.005 * aspect || p.x > 0.995 * aspect || p.y < 0.005 || p.y > 0.995);
  if (outside.length) return result('foraQuadro', outside);
  const hidden = names((p) => p.v < minVisibility);
  if (hidden.length) return result('pontosOcultos', hidden);
  if (len.trunk < MIN_TRUNK) return result('longe');
  if (dist(points.shoulder, other.shoulder) / (base?.len.trunk ?? len.trunk) < MIN_WIDTH) return result('naoFrontal');
  // Braço que encurta está vindo para a frente, e aí o ângulo não vale.
  if (base && Object.keys(len).some((k) => Math.abs(len[k] / base.len[k] - 1) > lengthTolerance)) return result('foraDoPlano');
  return result(null);
}

/** abdL / abdR: braço em relação ao tronco; 0 = junto ao corpo, 90 = na altura do ombro. lean: tronco para o lado, com sinal. */
export function measureFront(l, r) {
  const s = mid(l.shoulder, r.shoulder), h = mid(l.hip, r.hip);
  const down = { x: h.x - s.x, y: h.y - s.y };
  const abd = (p) => {
    const v = { x: p.elbow.x - p.shoulder.x, y: p.elbow.y - p.shoulder.y };
    return Math.abs(Math.atan2(down.x * v.y - down.y * v.x, down.x * v.x + down.y * v.y)) * DEG;
  };
  const abdL = abd(l), abdR = abd(r);
  return { abdL, abdR, abd: (abdL + abdR) / 2, uneven: Math.abs(abdL - abdR), lean: Math.atan2(-down.x, down.y) * DEG };
}
