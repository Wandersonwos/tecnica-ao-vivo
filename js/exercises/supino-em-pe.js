// Supino em pé com duas manoplas, cabos vindo de trás, filmado de lado. Limites: docs/REFERENCIAS.md
import { atMost, swingLimit, swingCheck, returnLimits, returnCheck, fullReturn, armSetup } from '../core/bracos.js';
import { pushPoints, lockoutLimit, lockoutCheck } from '../core/empurrar.js';

export default {
  id: 'supino-em-pe',
  name: 'Supino em pé com manoplas',
  machine: 'Standing Dual-Handle Chest Press',
  short: 'Supino em pé',
  notSeen: 'De lado a câmera não vê a abertura dos cotovelos, se os ombros sobem nem se a lombar arqueia.',

  points: pushPoints,
  rigid: ['trunk', 'thigh'],
  words: ['ida', 'volta'],
  startPose: (m) => m.kneeFlexion < 60 && Math.abs(m.trunk) < 35 && m.reach > 0 && m.reach < 85 && m.lift > -90 && m.lift < 25,
  startReason: 'posicaoInicial',

  signal: (m) => m.reach,
  reps: { start: 20, end: 16, minRange: 50 },

  limits: {
    ...lockoutLimit(30, 'A orientação é terminar quase sem travar o cotovelo (NFPT). O número é escolha deste app.'),
    recuo: {
      label: 'Volta: mão à frente do ombro, no máximo', unit: '%', default: 50, min: 20, max: 90, step: 5,
      why: 'Em % do comprimento da coxa. A orientação é voltar até perto do peito (NFPT). O número é escolha deste app.',
    },
    ...swingLimit(15, 'O corpo deve ficar estável; inclinar-se um pouco à frente desde o início é aceito. Não achei tolerância publicada: o número é escolha deste app.'),
    ...returnLimits,
  },

  progress: (m) => (m.reach - 35) / 85,
  checks: [
    swingCheck('Não empurre com o corpo.'),
    lockoutCheck('Estenda mais os braços.'),
    {
      id: 'recuo', label: 'Volta completa', unit: '%',
      evaluate: (rep, L) => fullReturn(rep, atMost(rep.atRest('reach'), L.recuo, 12), 'Traga as mãos até perto do peito.'),
    },
    returnCheck,
  ],
  setup: [...armSetup, 'Fique de costas para a máquina, com as mãos ao lado do peito. O app começa quando você ficar parado assim.'],
};
