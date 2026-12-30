// Thruster com manoplas: agachamento e desenvolvimento seguidos, filmado de lado. Limites: docs/REFERENCIAS.md
// A repetição é contada na subida dos braços; o agachamento é lido nos segundos anteriores.
import { atMost, armMargin, armSetup } from '../core/bracos.js';
import { pushPoints, lockoutLimit, lockoutCheck } from '../core/empurrar.js';

const PRESSING = 30; // % da coxa acima da posição inicial: a partir daqui os braços já estão empurrando

export default {
  id: 'thruster',
  name: 'Thruster com manoplas',
  machine: 'Dual-Handle Thruster',
  short: 'Thruster',
  notSeen: 'A câmera não vê se os joelhos caem para dentro nem se a lombar arredonda. Neste exercício o app também não avalia o calcanhar nem o ritmo.',

  points: pushPoints,
  rigid: ['thigh'],
  pullsUp: true,
  overhead: 'carga',
  startPose: (m) => m.kneeFlexion < 25 && Math.abs(m.trunk) < 25 && m.lift > -50 && m.lift < 50,
  startReason: 'posicaoInicial',

  signal: (m) => m.lift,
  reps: { start: 30, end: 25, minRange: 60, keep: 5 },

  limits: {
    coxa: {
      label: 'Agachamento: coxa acima da paralela, no máximo', unit: '°', default: 10, min: -20, max: 40, step: 1,
      why: 'A CrossFit pede o quadril abaixo do joelho. O app aceita a coxa perto da paralela.',
    },
    tronco: {
      label: 'Agachamento: inclinação máxima do tronco', unit: '°', default: 45, min: 10, max: 75, step: 1,
      why: 'Mesmo valor do agachamento goblet, que também leva a carga à frente. Escolha deste app.',
    },
    ordem: {
      label: 'Joelho: flexão máxima ao começar a empurrar', unit: '°', default: 45, min: 10, max: 90, step: 1,
      why: 'Primeiro estender as pernas, depois empurrar (CrossFit). O número é escolha deste app.',
    },
    ...lockoutLimit(25, 'Terminar com quadril, joelhos e braços estendidos (CrossFit). A folga é escolha deste app.'),
  },

  progress: (m) => m.lift / 115,
  checks: [
    {
      id: 'amplitude', label: 'Agachamento', unit: '°', cue: 'Agache mais.',
      evaluate: (rep, L, M) => atMost(rep.untilPeak('thigh', Math.min), L.coxa, M.deg),
    },
    {
      id: 'tronco', label: 'Tronco', unit: '°', cue: 'Peito mais alto.',
      evaluate: (rep, L, M) => atMost(rep.untilPeak('trunk', Math.max), L.tronco, M.deg),
    },
    {
      id: 'ordem', label: 'Pernas antes', unit: '°', cue: 'Estenda as pernas antes de empurrar.',
      evaluate(rep, L, M) {
        const first = rep.good.filter((s) => s.t <= rep.bottomTime && s.s < rep.base.signal + PRESSING).at(-1);
        return atMost(first?.m.kneeFlexion, L.ordem, armMargin(M));
      },
    },
    lockoutCheck('Estenda os braços no alto.'),
  ],
  setup: [...armSetup, 'Fique em pé com as manoplas na altura dos ombros. O app começa quando você ficar parado assim.'],
};
