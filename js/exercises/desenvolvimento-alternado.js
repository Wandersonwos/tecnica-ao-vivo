// Desenvolvimento alternado sentado, com manoplas, filmado de frente. Limites: docs/REFERENCIAS.md
import { atMost, armMargin, returnLimits, returnCheck, fullReturn } from '../core/bracos.js';

export default {
  id: 'desenvolvimento-alternado',
  name: 'Desenvolvimento alternado sentado',
  machine: 'Seated Alternating Shoulder Press',
  spoken: 'Desenvolvimento alternado',
  short: 'Desenvolvimento alternado',
  notSeen: 'De frente a câmera não vê a lombar arquear nem os cotovelos irem para trás. Também não avalia o braço que espera.',

  view: 'frente',
  points: ['shoulder', 'elbow', 'wrist', 'hip'],
  rigid: ['trunk'], // embaixo os cotovelos apontam para a câmera e o braço parece curto
  pullsUp: true,
  overhead: 'carga',
  perCount: 2, // conta cada braço; a máquina pode contar o par
  startPose: (m) => Math.max(m.handL, m.handR) < 55 && Math.min(m.handL, m.handR) > -35,
  startReason: 'posicaoOmbros',

  signal: (m) => m.hand,
  reps: { start: 20, end: 16, minRange: 40 },

  limits: {
    extensao: {
      label: 'Em cima: flexão máxima do cotovelo', unit: '°', default: 30, min: 5, max: 60, step: 1,
      why: 'Braço estendido no alto. Não achei tolerância publicada para o alternado: a folga é escolha deste app.',
    },
    baixo: {
      label: 'Embaixo: mão acima do ombro, no máximo', unit: '%', default: 40, min: 0, max: 80, step: 5,
      why: 'Em % do comprimento do tronco. A mão volta para perto do queixo ou do ombro (Sweat). O número é escolha deste app.',
    },
    lado: {
      label: 'Tronco: inclinação máxima para o lado', unit: '°', default: 8, min: 3, max: 25, step: 1,
      why: 'Inclinar-se para ajudar o braço é compensação. Não achei tolerância publicada: o número é escolha deste app.',
    },
    ...returnLimits,
  },

  progress: (m) => m.hand / 105,
  checks: [
    {
      id: 'lado', label: 'Tronco parado', unit: '°', cue: 'Não incline o corpo para o lado.',
      evaluate(rep, L, M) {
        const [from, max, min] = [rep.atRest('lean'), rep.max('lean'), rep.min('lean')];
        return atMost([from, max, min].includes(null) ? null : Math.max(max - from, from - min), L.lado, M.deg);
      },
    },
    { id: 'extensao', label: 'Extensão', unit: '°', cue: 'Estenda o braço no alto.', evaluate: (rep, L, M) => atMost(rep.atBottom('elbow'), L.extensao, armMargin(M)) },
    { id: 'baixo', label: 'Descida completa', unit: '%', evaluate: (rep, L) => fullReturn(rep, atMost(rep.atRest('hand'), L.baixo, 12), 'Desça a mão até o ombro.') },
    returnCheck,
  ],
  setup: [
    'Fique de frente para o celular, ou de costas. Aqui não é de lado.',
    'Precisam aparecer o quadril e as mãos com os braços esticados no alto. Pernas e pés podem ficar fora.',
    'Sente-se com as mãos na altura dos ombros. O app começa quando você ficar parado assim.',
  ],
};
