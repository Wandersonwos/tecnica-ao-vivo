// Desenvolvimento sentado com barra, filmado de lado. Limites: docs/REFERENCIAS.md
import { atMost, swingLimit, swingCheck, returnLimits, returnCheck, fullReturn, armSetup } from '../core/bracos.js';
import { pushPoints, lockoutLimit, lockoutCheck } from '../core/empurrar.js';

export default {
  id: 'desenvolvimento-sentado',
  name: 'Desenvolvimento sentado com barra',
  machine: 'Seated Barbell Shoulder Press',
  short: 'Desenvolvimento',
  notSeen: 'A câmera não separa o arco da lombar da inclinação do tronco, nem vê se um braço sobe mais que o outro.',

  points: pushPoints,
  rigid: ['thigh'], // ao erguer os braços o ombro sobe e o tronco parece mais comprido
  pullsUp: true,
  overhead: 'carga',
  startPose: (m) => m.thigh < 40 && Math.abs(m.trunk) < 35 && m.lift > -55 && m.lift < 60,
  startReason: 'posicaoInicial',

  signal: (m) => m.lift,
  reps: { start: 20, end: 16, minRange: 55 },

  limits: {
    ...lockoutLimit(25, 'Cotovelos estendidos no alto (ACE; Coratella, 2022). A folga é escolha deste app.'),
    baixo: {
      label: 'Embaixo: mão acima do ombro, no máximo', unit: '%', default: 45, min: 0, max: 80, step: 5,
      why: 'Em % do comprimento da coxa. No estudo a barra parte do alto do peito (Coratella, 2022). 45% é mais ou menos a altura do queixo, escolha deste app.',
    },
    ...swingLimit(15, 'Inclinar-se para trás é o erro mais citado. Não achei tolerância publicada: o número é escolha deste app.'),
    ...returnLimits,
  },

  progress: (m) => m.lift / 115,
  checks: [
    swingCheck('Não incline o tronco para trás.'),
    lockoutCheck('Estenda os braços no alto.'),
    {
      id: 'baixo', label: 'Descida completa', unit: '%',
      evaluate: (rep, L) => fullReturn(rep, atMost(rep.atRest('lift'), L.baixo, 12), 'Desça mais a barra.'),
    },
    returnCheck,
  ],
  setup: [...armSetup, 'Sente-se com a barra na altura dos ombros. O app começa quando você ficar parado assim.'],
};
