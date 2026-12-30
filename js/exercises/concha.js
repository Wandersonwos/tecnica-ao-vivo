// Concha (clam), deitado de lado, filmada de frente. Limites: docs/REFERENCIAS.md
import { atLeast } from '../core/checks.js';
import { slowLimits, slowCheck, tiltLimit, tiltCheck } from '../core/pernas.js';
import { lyingView, lyingSetup } from '../core/deitado.js';

export default {
  id: 'concha',
  name: 'Concha, deitado de lado',
  machine: 'Mat Side-Lying Clam',
  spoken: 'Concha',
  short: 'Concha',
  notSeen: 'A câmera não vê se o quadril roda para trás, que é o erro principal: cuide disso você. Também não vê bem se os pés se separam.',

  ...lyingView,
  points: ['shoulder', 'hip', 'knee'], // com os joelhos dobrados, os tornozelos ficam escondidos
  low: ['shoulder', 'hip', 'knee'],
  pullsUp: true,
  words: ['abertura', 'volta'],
  startPose: (m) => Math.abs(m.tilt) < 25 && m.open > 5 && m.open < 60,

  signal: (m) => m.open,
  reps: { start: 10, end: 7, minRange: 14 },

  limits: {
    abertura: {
      label: 'Abertura mínima dos joelhos', unit: '%', default: 30, min: 10, max: 70, step: 5,
      why: 'Quanto os joelhos se afastam, em % do tronco: 30% são cerca de 20 a 25° de coxa. Não achei valor publicado: o número é escolha deste app.',
    },
    ...tiltLimit(10, 'O tronco fica parado. Não achei tolerância publicada: o número é escolha deste app.'),
    ...slowLimits,
  },

  progress: (m, L) => (m.open - 35) / L.abertura,
  checks: [
    {
      id: 'amplitude', label: 'Abertura', unit: '%', cue: 'Abra mais o joelho, sem rodar o quadril.',
      evaluate(rep, L) {
        const from = rep.atRest('open'), to = rep.atBottom('open');
        return atLeast(from === null || to === null ? null : to - from, L.abertura, 5);
      },
    },
    tiltCheck('Mantenha o tronco parado.'),
    slowCheck,
  ],
  setup: [...lyingSetup, 'Deite-se de lado, joelhos dobrados e um sobre o outro. O app começa quando você ficar parado assim.'],
};
