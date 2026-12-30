// Puxada com braços estendidos na corda, tronco inclinado, filmada de lado. Limites: docs/REFERENCIAS.md
import { atMost, armMargin, armPoints, swingLimit, swingCheck, returnLimits, returnCheck, fullReturn, armSetup } from '../core/bracos.js';

export default {
  id: 'puxada-bracos-estendidos',
  name: 'Puxada com braços estendidos',
  machine: 'Bent-Over Tricep Rope Straight Arm Pulldown',
  short: 'Braços estendidos',
  notSeen: 'A câmera não vê se a lombar arredonda nem o trabalho das escápulas.',

  points: armPoints,
  rigid: ['trunk', 'thigh', 'arm'],
  // Com os braços erguidos o modelo desloca o ombro e o braço parece até 30% mais curto que embaixo.
  stretch: { arm: 0.15 },
  startPose: (m) => m.shoulderFlexion > 65 && m.elbowFlexion < 60 && m.trunk > -10 && m.trunk < 80,
  overhead: 'descanso', // começa com os braços erguidos
  startReason: 'posicaoInicial',

  signal: (m) => -m.shoulderFlexion,
  reps: { start: 18, end: 15, minRange: 45 },

  limits: {
    braco: {
      label: 'Embaixo: braço à frente do tronco, no máximo', unit: '°', default: 15, min: -10, max: 45, step: 1,
      why: 'Puxar até os braços ficarem ao lado do corpo (ExRx; só o resumo). A folga é escolha deste app.',
    },
    dobra: {
      label: 'Cotovelo: flexão máxima', unit: '°', default: 40, min: 15, max: 80, step: 1,
      why: 'Cotovelos fixos em cerca de 30° (ExRx; só o resumo) ou estendidos (estudo, 2022). A folga é escolha deste app.',
    },
    ...swingLimit(15, 'Subir e descer o tronco ajuda a carga. Não achei tolerância publicada: o número é escolha deste app.'),
    ...returnLimits,
  },

  progress: (m, L) => (120 - m.shoulderFlexion) / (120 - L.braco),
  checks: [
    {
      id: 'cotovelo', label: 'Cotovelo', unit: '°', cue: 'Braços mais esticados.',
      evaluate: (rep, L, M) => atMost(rep.max('elbowFlexion'), L.dobra, armMargin(M)),
    },
    swingCheck(),
    {
      id: 'amplitude', label: 'Amplitude', unit: '°',
      evaluate(rep, L, M) {
        const pull = atMost(rep.atBottom('shoulderFlexion'), L.braco, armMargin(M));
        return pull.status === 'corrigir' ? { ...pull, cue: 'Leve as mãos até as coxas.' } : fullReturn(rep, pull, 'Deixe os braços subirem mais.');
      },
    },
    returnCheck,
  ],
  setup: [...armSetup, 'Segure a corda com os braços à frente e o tronco inclinado. O app começa quando você ficar parado assim.'],
};
