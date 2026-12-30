// Prancha nos antebraços, filmada de lado. Limites: docs/REFERENCIAS.md
import { atMost } from '../core/checks.js';
import { facingProne } from '../core/geometry.js';

export default {
  id: 'prancha',
  name: 'Prancha nos antebraços',
  machine: 'Bodyweight Plank',
  spoken: 'Prancha',
  short: 'Prancha',
  notSeen: 'A câmera não vê a lombar arquear com o quadril no lugar, os joelhos dobrarem, a cabeça nem se a barriga está contraída.',

  points: ['shoulder', 'elbow', 'hip', 'knee'],
  visibility: { knee: 0.3 }, // deitado, o modelo completo dá 0,3 a 0,6 ao joelho mesmo quando o acerta
  rigid: ['trunk', 'thigh'],
  facing: facingProne,
  startPose: (m) => m.trunk > 60 && m.trunk < 115 && Math.abs(m.hipBend) < 40 && m.elbowLift < -40,
  startReason: 'posicaoPrancha',
  hold: { inPose: (m) => m.trunk > 50 && m.trunk < 130 && Math.abs(m.hipBend) < 70 && m.elbowLift < -25 },

  limits: {
    caido: {
      label: 'Quadril caído: dobra máxima', unit: '°', default: 8, min: 3, max: 30, step: 1,
      why: 'Em testes de prancha é comum parar com cerca de 5 cm de desvio do quadril, uns 9° (conta deste app). O padrão é 8° porque a câmera lê o quadril caído alguns graus a menos. Não há consenso sobre o número.',
    },
    alto: {
      label: 'Quadril alto: dobra máxima', unit: '°', default: 15, min: 3, max: 45, step: 1,
      why: 'Um estudo de 2019 usou 165° entre ombro, quadril e pé, ou seja, 15° de dobra, sem validar o número.',
    },
    cotovelo: {
      label: 'Cotovelo: distância máxima da vertical do ombro', unit: '°', default: 20, min: 5, max: 45, step: 1,
      why: 'Cotovelo embaixo do ombro, braço na vertical (ACE). Não achei tolerância publicada: o número é escolha deste app.',
    },
  },

  checks: [
    { id: 'caido', label: 'Quadril caído', unit: '°', cue: 'Suba o quadril.', evaluate: (m, L, M) => atMost(neg(m.hipBend), L.caido, M.deg) },
    { id: 'alto', label: 'Quadril alto', unit: '°', cue: 'Abaixe o quadril.', evaluate: (m, L, M) => atMost(pos(m.hipBend), L.alto, M.deg) },
    { id: 'cotovelo', label: 'Cotovelo', unit: '°', cue: 'Cotovelos embaixo dos ombros.', evaluate: (m, L, M) => atMost(m.upperArm === null ? null : Math.abs(m.upperArm), L.cotovelo, M.deg) },
  ],
  setup: [
    'Celular no chão ou bem baixo, exatamente de lado e na horizontal, para caber da cabeça aos pés.',
    'O cotovelo, o quadril e o joelho do lado da câmera precisam aparecer o tempo todo.',
    'Apoie os antebraços e as pontas dos pés, com o corpo reto. O tempo começa quando você ficar parado assim.',
  ],
};
/** null continua null: o que não foi visto não vira zero. */
const pos = (v) => (Number.isFinite(v) ? Math.max(0, v) : null);
const neg = (v) => (Number.isFinite(v) ? Math.max(0, -v) : null);
