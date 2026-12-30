// Elevação lateral da perna, deitado de lado, filmada de frente. Limites: docs/REFERENCIAS.md
import { atMost, atLeast } from '../core/checks.js';
import { slowLimits, slowCheck, tiltLimit, tiltCheck } from '../core/pernas.js';
import { lyingView, lyingSetup } from '../core/deitado.js';

export default {
  id: 'perna-de-lado',
  name: 'Elevação lateral da perna, deitado',
  machine: 'Mat Side-Leg Lift',
  spoken: 'Elevação lateral da perna',
  short: 'Perna de lado',
  notSeen: 'A câmera não vê se o quadril roda para trás, se a perna vai para a frente nem se o pé aponta para cima.',

  ...lyingView,
  points: ['shoulder', 'hip', 'knee', 'ankle'],
  low: ['shoulder', 'hip'], // a perna de baixo pode ficar dobrada
  rigid: ['trunk', 'thigh'],
  pullsUp: true,
  startPose: (m) => Math.abs(m.tilt) < 25 && m.legUp > -20 && m.legUp < 20 && m.knee < 35,

  signal: (m) => m.legUp,
  reps: { start: 10, end: 7, minRange: 12 },

  limits: {
    altura: {
      label: 'No alto: abertura mínima da perna', unit: '°', default: 25, min: 10, max: 60, step: 1,
      why: 'Um estudo pediu cerca de 30° (Boren, 2011). A folga é escolha deste app.',
    },
    joelho: { label: 'Joelho dobrado, no máximo', unit: '°', default: 25, min: 5, max: 60, step: 1, why: 'A perna de cima fica esticada (Boren, 2011). A folga é escolha deste app.' },
    ...tiltLimit(10, 'O tronco fica parado. Não achei tolerância publicada: o número é escolha deste app.'),
    ...slowLimits,
  },

  progress: (m, L) => m.legUp / L.altura,
  checks: [
    { id: 'joelho', label: 'Perna esticada', unit: '°', cue: 'Estique a perna.', evaluate: (rep, L, M) => atMost(rep.atBottom('knee'), L.joelho, M.deg) },
    { id: 'amplitude', label: 'Altura da perna', unit: '°', cue: 'Suba mais a perna.', evaluate: (rep, L, M) => atLeast(rep.atBottom('legUp'), L.altura, M.deg) },
    tiltCheck('Mantenha o tronco parado.'),
    slowCheck,
  ],
  setup: [...lyingSetup, 'Deite-se de lado, a perna de cima esticada sobre a outra. O app começa quando você ficar parado assim.'],
};
