// Esqueleto 2D sintético (proporções de Winter) visto de lado, para testar sem câmera.
import { POINTS } from '../js/core/geometry.js';
const R = Math.PI / 180, H = 1.8;
const SEG = { shank: 0.246 * H, thigh: 0.245 * H, trunk: 0.288 * H };
export const ASPECT = 0.75;

/** pose em graus: { knee, tibia, trunk }. Devolve 33 pontos normalizados. */
export function landmarks({ knee, tibia, trunk, heel = 0, arm, elbow = 0, open = 0, openFore = open }, { dir = 1, turn = 0, noise = 0, scale = 1 / 2.6, front = null } = {}) {
  const ankle = { x: 0, y: 0.09 + 0.15 * Math.tan(heel * R) }; // o pé gira sobre a ponta
  const k = { x: SEG.shank * Math.sin(tibia * R), y: ankle.y + SEG.shank * Math.cos(tibia * R) };
  const th = (knee - tibia) * R;
  const h = { x: k.x - SEG.thigh * Math.sin(th), y: k.y + SEG.thigh * Math.cos(th) };
  const s = { x: h.x + SEG.trunk * Math.sin(trunk * R), y: h.y + SEG.trunk * Math.cos(trunk * R) };
  const heelY = 0.03 + 0.2 * Math.tan(heel * R);
  const pts = {
    ear: { x: s.x + 0.05, y: s.y + 0.25 }, shoulder: s, elbow: { x: s.x, y: s.y - 0.25 }, wrist: { x: s.x + 0.1, y: s.y },
    hip: h, knee: k, ankle, heel: { x: -0.05, y: heelY }, toe: { x: 0.15, y: 0.03 },
  };
  if (arm !== undefined) { // ombro (0 = junto ao tronco, + = à frente) e cotovelo (0 = esticado); open: braço e antebraço apontados para a câmera
    const near = Math.cos(open * R), nearFore = Math.cos(openFore * R);
    const dirOf = (a) => [-Math.sin(trunk * R) * Math.cos(a * R) + Math.cos(trunk * R) * Math.sin(a * R), -Math.cos(trunk * R) * Math.cos(a * R) - Math.sin(trunk * R) * Math.sin(a * R)];
    const [ax, ay] = dirOf(arm), [fx, fy] = dirOf(arm + elbow);
    pts.elbow = { x: s.x + 0.186 * H * near * ax, y: s.y + 0.186 * H * near * ay };
    pts.wrist = { x: pts.elbow.x + 0.146 * H * nearFore * fx, y: pts.elbow.y + 0.146 * H * nearFore * fy };
  }
  const out = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
  const rnd = () => (Math.random() - 0.5) * 2 * noise;
  for (const [side, off] of [['left', 1], ['right', -1]]) {
    for (const [n, i] of Object.entries(POINTS[side])) {
      // front: perna da frente numa passada; a outra fica 0,7 m atrás
      const back = front && side !== front && ['knee', 'ankle', 'heel', 'toe'].includes(n) ? (n === 'knee' ? -0.35 : -0.7) * dir : 0;
      const wide = ['shoulder', 'hip'].includes(n) ? off * turn * 0.2 : 0;
      out[i] = {
        x: 0.5 + ((pts[n].x * dir + wide + back) * scale) / ASPECT + rnd(), y: 0.95 - pts[n].y * scale + rnd(),
        visibility: side === 'left' ? 0.95 : 0.7,
      };
    }
  }
  return out;
}

const mix = (a, b, f) => Object.fromEntries(Object.keys(b).map((k) => [k, (a[k] ?? 0) + (b[k] - (a[k] ?? 0)) * f]));
const ease = (x) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2;
export const STAND = { knee: 6, tibia: 3, trunk: 4 };

/** Gera quadros: 2 s em pé e depois n repetições. onFrame pode alterar cada quadro. */
export function* series(bottom, { reps = 3, down = 2, hold = 0.2, up = 1.3, rest = 0.7, fps = 20, view = {}, top = STAND, stand = STAND, lead = 2, shape, alter } = {}) {
  const cycle = down + hold + up + rest;
  for (let i = 0; i / fps < lead + reps * cycle; i++) {
    const t = i / fps;
    const c = t < lead ? null : (t - lead) % cycle;
    const n = t < lead ? -1 : Math.floor((t - lead) / cycle);
    let f = 0;
    if (c !== null) f = c < down ? ease(c / down) : c < down + hold ? 1 : 1 - ease((c - down - hold) / up);
    let pose = mix(n > 0 || (n === 0 && c > down) ? top : stand, bottom, f);
    if (n === reps - 1 && c > down) pose = mix(stand, bottom, f);
    if (shape) pose = shape(pose, { c, f, down, hold, up });
    let lm = landmarks(pose, view);
    if (alter) lm = alter(lm, { t, c, n, f });
    yield { t, lm };
  }
}
