// Tríceps na corda (pushdown), em pé, filmado de lado. Limites: docs/REFERENCIAS.md
import { atMost, atLeast, armMargin, armPoints, swingLimit, swingCheck, elbowStillLimit, elbowStillCheck, returnLimits, returnCheck, fullReturn, armSetup } from '../core/bracos.js';

export default {
  id: 'triceps-corda',
  name: 'Tríceps na corda',
  machine: 'Standing Tricep Rope Pushdown',
  short: 'Tríceps',
  notSeen: 'De lado a câmera não vê se os cotovelos abrem nem se a corda se separa embaixo.',

  points: armPoints,
  rigid: ['trunk', 'thigh', 'arm'],
  startPose: (m) => m.elbowFlexion > 60 && m.elbowFlexion < 150 && Math.abs(m.shoulderFlexion) < 50 && m.trunk < 45 && m.trunk > -15,
  startReason: 'posicaoInicial',

  // Conta pelo cotovelo que estica.
  signal: (m) => -m.elbowFlexion,
  reps: { start: 18, end: 15, minRange: 40 },

  limits: {
    embaixo: {
      label: 'Embaixo: flexão máxima do cotovelo', unit: '°', default: 15, min: 0, max: 50, step: 1,
      why: 'Protocolo de estudo: de 90° até esticar por completo, 0° (2024, com alça, não corda). A folga é escolha deste app.',
    },
    encima: {
      label: 'Em cima: flexão mínima do cotovelo', unit: '°', default: 80, min: 45, max: 130, step: 1,
      why: 'Protocolo de estudo: a volta vai até 90° (2024). Os 10° a menos são escolha deste app.',
    },
    ...elbowStillLimit,
    ...swingLimit(12, 'Na execução estrita só o cotovelo se move. Não achei tolerância publicada: o número é escolha deste app.'),
    ...returnLimits,
  },

  progress: (m, L) => (90 - m.elbowFlexion) / (90 - L.embaixo),
  checks: [
    elbowStillCheck,
    swingCheck(),
    {
      id: 'amplitude', label: 'Extensão', unit: '°', cue: 'Estenda os cotovelos até o fim.',
      evaluate: (rep, L, M) => atMost(rep.atBottom('elbowFlexion'), L.embaixo, armMargin(M)),
    },
    {
      id: 'volta', label: 'Volta completa', unit: '°',
      evaluate: (rep, L, M) => fullReturn(rep, atLeast(rep.atRest('elbowFlexion'), L.encima, armMargin(M)), 'Deixe a corda subir mais.'),
    },
    returnCheck,
  ],
  setup: [...armSetup, 'Segure a corda com os cotovelos dobrados, junto ao corpo. O app começa quando você ficar parado assim.'],
};
