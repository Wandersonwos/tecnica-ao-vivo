// Pallof press em pé, no cabo, filmado de lado. Limites: docs/REFERENCIAS.md
import { atMost, swingLimit, swingCheck, returnLimits, returnCheck, fullReturn, armSetup } from '../core/bracos.js';
import { pushPoints, lockoutLimit, lockoutCheck } from '../core/empurrar.js';

export default {
  id: 'pallof',
  name: 'Pallof press em pé',
  machine: 'Pallof Press',
  spoken: 'Pallof press',
  short: 'Pallof press',
  notSeen: 'A câmera não vê o tronco girar para o lado do cabo, que é o erro principal: resistir ao giro é o objetivo. Cuide disso você.',

  points: pushPoints,
  rigid: ['trunk', 'thigh'],
  words: ['ida', 'volta'],
  startPose: (m) => m.kneeFlexion < 60 && Math.abs(m.trunk) < 30 && m.reach > 0 && m.reach < 85 && m.lift > -100 && m.lift < 25,
  startReason: 'posicaoInicial',

  signal: (m) => m.reach,
  reps: { start: 20, end: 16, minRange: 40 },

  limits: {
    ...lockoutLimit(25, 'Os braços estendem à frente do peito. A folga é escolha deste app.'),
    recuo: {
      label: 'Volta: mão à frente do ombro, no máximo', unit: '%', default: 55, min: 20, max: 90, step: 5,
      why: 'Em % do comprimento da coxa. As mãos voltam até o peito. O número é escolha deste app.',
    },
    ...swingLimit(10, 'O tronco fica parado. Não achei tolerância publicada: o número é escolha deste app.'),
    ...returnLimits,
    totalMax: { ...returnLimits.totalMax, default: 12, why: 'Há quem segure uns segundos com os braços estendidos. O número é escolha deste app.' },
  },

  progress: (m) => (m.reach - 35) / 85,
  checks: [
    swingCheck('Mantenha o tronco parado.'),
    lockoutCheck('Estenda mais os braços.'),
    {
      id: 'recuo', label: 'Volta completa', unit: '%',
      evaluate: (rep, L) => fullReturn(rep, atMost(rep.atRest('reach'), L.recuo, 12), 'Traga as mãos até o peito.'),
    },
    returnCheck,
  ],
  setup: [
    ...armSetup,
    'O cabo vem do lado do corpo. Ponha o celular do outro lado, para o cabo não passar na frente.',
    'Segure a manopla no peito. O app começa quando você ficar parado assim.',
  ],
};
