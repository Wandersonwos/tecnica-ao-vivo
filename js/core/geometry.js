// Medidas em 2D no plano da imagem. Com a câmera de lado, este é o plano do movimento.
// Coordenadas normalizadas do MediaPipe são corrigidas pela proporção do quadro,
// senão os ângulos sairiam distorcidos.

export const POINTS = {
  left: { ear: 7, shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27, heel: 29, toe: 31 },
  right: { ear: 8, shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28, heel: 30, toe: 32 },
};

export const POINT_NAMES = {
  shoulder: 'ombro', elbow: 'cotovelo', wrist: 'punho', hip: 'quadril', knee: 'joelho', ankle: 'tornozelo', heel: 'calcanhar', toe: 'ponta do pé',
};

const DEG = 180 / Math.PI;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Ângulo interno (0–180°) no ponto b. */
export function angleAt(a, b, c) {
  const ux = a.x - b.x, uy = a.y - b.y, vx = c.x - b.x, vy = c.y - b.y;
  return Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)) * DEG;
}

/** Pontos de um lado do corpo, em unidades de altura da imagem. */
export function sidePoints(landmarks, side, aspect) {
  const out = {};
  for (const [name, i] of Object.entries(POINTS[side])) {
    const p = landmarks[i];
    out[name] = { x: p.x * aspect, y: p.y, v: p.visibility ?? 0 };
  }
  return out;
}

/** +1 se a pessoa olha para a direita da imagem, -1 para a esquerda. */
export const facing = (p) => (p.toe.x >= p.heel.x ? 1 : -1);

/** Ajoelhado, os pés apontam para trás: quem diz a frente é o joelho. */
export const facingKneeling = (p) => (p.knee.x >= p.ankle.x ? 1 : -1);

/** De barriga para baixo: a frente é para onde fica a cabeça. */
export const facingProne = (p) => (p.shoulder.x >= p.hip.x ? 1 : -1);

/**
 * Ângulos em graus:
 *  kneeFlexion / hipFlexion: 0 = articulação estendida
 *  trunk:  inclinação da linha quadril–ombro; 0 = vertical, 90 = horizontal, + = para a frente
 *  tibia:  inclinação da canela; 0 = vertical, + = joelho à frente do tornozelo
 *  thigh:  coxa em relação ao chão; 90 = em pé, 0 = paralela, negativo = quadril abaixo do joelho
 *  foot:   inclinação do pé; aumenta quando o calcanhar sobe
 *  elbowFlexion: 0 = braço esticado
 *  shoulderFlexion: braço em relação ao tronco; 0 = ao lado do corpo, + = para a frente, - = para trás
 *  upperArm: braço em relação à vertical; 0 = cotovelo embaixo do ombro, + = cotovelo à frente
 *  hipBend: como hipFlexion, mas com sinal; negativo = quadril além da linha ombro–joelho
 * reach / lift: mão à frente / acima do ombro, em % do comprimento da coxa; elbowLift: cotovelo acima do ombro
 * ankleY: altura do tornozelo na imagem (cresce para baixo), na mesma unidade dos pontos
 */
export function measure(p, dir) {
  const thighLen = dist(p.hip, p.knee);
  return {
    kneeFlexion: 180 - angleAt(p.hip, p.knee, p.ankle),
    hipFlexion: 180 - angleAt(p.shoulder, p.hip, p.knee),
    trunk: Math.atan2((p.shoulder.x - p.hip.x) * dir, p.hip.y - p.shoulder.y) * DEG,
    tibia: Math.atan2((p.knee.x - p.ankle.x) * dir, p.ankle.y - p.knee.y) * DEG,
    thigh: thighLen ? Math.asin(Math.max(-1, Math.min(1, (p.knee.y - p.hip.y) / thighLen))) * DEG : 0,
    foot: Math.atan2(p.toe.y - p.heel.y, Math.abs(p.toe.x - p.heel.x)) * DEG,
    elbowFlexion: 180 - angleAt(p.shoulder, p.elbow, p.wrist),
    shoulderFlexion: armToTrunk(p, dir),
    upperArm: Math.atan2((p.elbow.x - p.shoulder.x) * dir, p.elbow.y - p.shoulder.y) * DEG,
    hipBend: hipBend(p, dir),
    reach: thighLen ? (100 * (p.wrist.x - p.shoulder.x) * dir) / thighLen : null,
    lift: thighLen ? (100 * (p.shoulder.y - p.wrist.y)) / thighLen : null,
    elbowLift: thighLen ? (100 * (p.shoulder.y - p.elbow.y)) / thighLen : null,
    ankleY: p.ankle.y,
  };
}

function hipBend(p, dir) {
  const ux = p.hip.x - p.knee.x, uy = p.hip.y - p.knee.y, vx = p.shoulder.x - p.hip.x, vy = p.shoulder.y - p.hip.y;
  return Math.atan2((ux * vy - uy * vx) * dir, ux * vx + uy * vy) * DEG;
}

/** Ângulo com sinal entre o braço e a linha ombro–quadril, de -180 a 180. */
function armToTrunk(p, dir) {
  const ux = (p.hip.x - p.shoulder.x) * dir, uy = p.hip.y - p.shoulder.y;
  const vx = (p.elbow.x - p.shoulder.x) * dir, vy = p.elbow.y - p.shoulder.y;
  return -Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) * DEG;
}

export const lengths = (p) => ({
  trunk: dist(p.shoulder, p.hip), thigh: dist(p.hip, p.knee), shank: dist(p.knee, p.ankle),
  arm: dist(p.shoulder, p.elbow), forearm: dist(p.elbow, p.wrist),
});

export function median(values) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
