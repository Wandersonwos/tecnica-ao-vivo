// Crucifixo inverso curvado, com manoplas, filmado de lado. Limites: docs/REFERENCIAS.md
// Os braços abrem na direção da câmera; o que se mede é a altura da mão, que a abertura não distorce.
import { atLeast, armPoints, swingLimit, swingCheck, returnLimits, returnCheck, fullReturn, armSetup } from '../core/bracos.js';

export default {
  id: 'crucifixo-inverso',
  name: 'Crucifixo inverso curvado',
  machine: 'Bent-Over Dual-Handle Reverse Fly',
  short: 'Crucifixo inverso',
  notSeen: 'De lado a câmera não vê quanto os cotovelos dobram, se um braço sobe mais que o outro, as escápulas nem se a lombar arredonda.',

  points: armPoints,
  rigid: ['trunk', 'thigh'],
  pullsUp: true,
  startPose: (m) => m.trunk > 20 && m.trunk < 100 && m.lift < -85,
  startReason: 'posicaoInicial',

  signal: (m) => m.lift,
  reps: { start: 18, end: 14, minRange: 35 },

  limits: {
    altura: {
      label: 'Em cima: mão abaixo do ombro, no máximo', unit: '%', default: 45, min: 0, max: 90, step: 5,
      why: 'Em % do comprimento da coxa. A orientação é levar os braços até a altura dos ombros. Não achei tolerância publicada: o número é escolha deste app.',
    },
    inclinacao: {
      label: 'Tronco: inclinação mínima', unit: '°', default: 45, min: 10, max: 80, step: 1,
      why: 'Ângulo a partir da vertical. As fontes pedem o tronco quase na horizontal (Healthline, 2020), e a ExRx diz que 45° ainda é pouco. O app só aponta abaixo disso; o número é escolha deste app.',
    },
    ...swingLimit(15, 'O tronco deve ficar parado. Não achei tolerância publicada: o número é escolha deste app.'),
    ...returnLimits,
  },

  progress: (m, L) => (120 + m.lift) / (120 - L.altura),
  checks: [
    {
      id: 'inclinacao', label: 'Inclinação', unit: '°', cue: 'Incline mais o tronco.',
      evaluate: (rep, L, M) => atLeast(rep.atRest('trunk'), L.inclinacao, M.deg),
    },
    swingCheck('Não levante o tronco.'),
    {
      id: 'amplitude', label: 'Altura da mão', unit: '%',
      evaluate(rep, L) {
        const top = atLeast(rep.atBottom('lift'), -L.altura, 12);
        return top.status === 'corrigir' ? { ...top, cue: 'Abra mais os braços, até a altura dos ombros.' } : fullReturn(rep, top, 'Desça os braços até o fim.');
      },
    },
    returnCheck,
  ],
  setup: [...armSetup, 'Segure as manoplas, incline o tronco e deixe os braços pendurados. O app começa quando você ficar parado assim.'],
};
