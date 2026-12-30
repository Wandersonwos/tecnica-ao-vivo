// Cachorro olhando para baixo, alternando os calcanhares, filmado de lado. Limites: docs/REFERENCIAS.md
import { atMost, atLeast } from '../core/checks.js';
import { facingProne } from '../core/geometry.js';

export default {
  id: 'cachorro',
  name: 'Cachorro olhando para baixo, com calcanhares',
  machine: 'Dynamic Downward Dog with Heel Raises',
  spoken: 'Cachorro olhando para baixo, alternando os calcanhares',
  short: 'Cachorro',
  notSeen: 'A câmera não vê se as costas arredondam, e o app não conta os calcanhares. Joelhos dobrados não são corrigidos: ao alternar os pés, um deles dobra.',

  points: ['shoulder', 'elbow', 'wrist', 'hip', 'knee'],
  rigid: ['trunk', 'thigh'],
  facing: facingProne,
  startPose: (m) => m.trunk > 95 && m.trunk < 175 && m.hipFlexion > 45 && m.kneeFlexion < 80 && m.elbowLift < 0,
  startReason: 'posicaoCachorro',
  hold: { inPose: (m) => m.trunk > 80 && m.hipFlexion > 15 && m.elbowLift < 0 },

  limits: {
    quadril: {
      label: 'Quadril: dobra mínima', unit: '°', default: 65, min: 30, max: 110, step: 1,
      why: 'Entre o tronco e as coxas, 0° = corpo reto. O quadril aponta para o alto. O número é escolha deste app.',
    },
    ombro: {
      label: 'Braços fora da linha do tronco, no máximo', unit: '°', default: 30, min: 5, max: 60, step: 1,
      why: 'Mãos, ombros e quadril em linha. O número é escolha deste app, folgado para quem tem ombros mais presos.',
    },
    cotovelo: { label: 'Cotovelo dobrado, no máximo', unit: '°', default: 25, min: 5, max: 60, step: 1, why: 'Braços estendidos. A folga é escolha deste app.' },
  },

  checks: [
    { id: 'quadril', label: 'Quadril no alto', unit: '°', cue: 'Suba mais o quadril.', evaluate: (m, L, M) => atLeast(m.hipFlexion, L.quadril, M.deg) },
    { id: 'cotovelo', label: 'Braços estendidos', unit: '°', cue: 'Estique os braços.', evaluate: (m, L, M) => atMost(m.elbowFlexion, L.cotovelo, M.deg) },
    {
      id: 'ombro', label: 'Braços na linha do tronco', unit: '°', cue: 'Empurre o chão e leve o peito em direção às pernas.',
      evaluate: (m, L, M) => atMost(Number.isFinite(m.shoulderFlexion) ? 180 - Math.abs(m.shoulderFlexion) : null, L.ombro, M.deg),
    },
  ],
  setup: [
    'Celular baixo, exatamente de lado, para caber das mãos aos pés.',
    'O braço, o quadril e o joelho do lado da câmera precisam aparecer o tempo todo.',
    'Mãos e pés no chão, quadril no alto. O tempo começa quando você ficar parado assim.',
  ],
};
