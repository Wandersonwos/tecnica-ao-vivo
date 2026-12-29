// Rosca direta em pé, filmada de lado. Limites: docs/REFERENCIAS.md
import { atMost, atLeast, armMargin, armPoints, swingLimit, swingCheck, elbowStillLimit, elbowStillCheck, returnLimits, returnCheck, fullReturn, armSetup } from '../core/bracos.js';

export default {
  id: 'rosca-direta',
  name: 'Rosca direta com barra',
  machine: 'Standing Barbell Biceps Curl',
  short: 'Rosca',
  notSeen: 'De lado a câmera não vê se os cotovelos abrem, se os punhos dobram nem se um braço faz mais força.',

  points: armPoints,
  rigid: ['trunk', 'thigh', 'arm'],
  startPose: (m) => m.elbowFlexion < 50 && Math.abs(m.trunk) < 25 && Math.abs(m.shoulderFlexion) < 40,
  startReason: 'posicaoInicial',
  pullsUp: true,

  signal: (m) => m.elbowFlexion,
  reps: { start: 20, end: 17, minRange: 45 },

  limits: {
    alto: {
      label: 'Amplitude: flexão mínima do cotovelo no alto', unit: '°', default: 110, min: 70, max: 145, step: 1,
      why: 'Não achei valor medido para a flexão completa com barra. 110° é escolha deste app.',
    },
    baixo: {
      label: 'Embaixo: flexão máxima do cotovelo', unit: '°', default: 35, min: 5, max: 70, step: 1,
      why: 'A barra pode parar nas coxas sem esticar tudo (protocolo de estudo, 2023). O número é escolha deste app.',
    },
    ...elbowStillLimit,
    ...swingLimit(15, 'Rosca estrita não tem balanço. Um trabalho de alunos mediu 12° com carga leve e 35° com pesada (só o resumo). O número é escolha deste app.'),
    ...returnLimits,
  },

  progress: (m, L) => m.elbowFlexion / L.alto,
  checks: [
    swingCheck(),
    elbowStillCheck,
    {
      id: 'amplitude', label: 'Amplitude', unit: '°', cue: 'Suba mais a barra.',
      evaluate: (rep, L, M) => atLeast(rep.atBottom('elbowFlexion'), L.alto, armMargin(M)),
    },
    {
      id: 'extensao', label: 'Extensão', unit: '°',
      evaluate: (rep, L, M) => fullReturn(rep, atMost(rep.atRest('elbowFlexion'), L.baixo, armMargin(M)), 'Desça até quase esticar os braços.'),
    },
    returnCheck,
  ],
  setup: [...armSetup, 'Fique em pé com a barra nas mãos e os braços esticados. O app começa quando você ficar parado assim.'],
};
