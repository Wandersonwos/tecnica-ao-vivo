// Ponte com extensão de uma perna, filmada de lado. Conta cada perna esticada. Limites: docs/REFERENCIAS.md
import { atMost } from '../core/checks.js';
import { legView, slowLimits, slowCheck, floorSetup } from '../core/pernas.js';

export default {
  id: 'ponte-perna',
  name: 'Ponte com extensão de perna',
  machine: 'Bridge With Leg Extension',
  spoken: 'Ponte com extensão de perna',
  short: 'Ponte com perna',
  notSeen: 'A câmera não vê a lombar arquear nem um lado do quadril cair mais que o outro, que é o erro comum quando só um pé apoia.',

  ...legView(null), // aqui a perna que se move é a mais esticada
  rigid: ['trunk', 'thigh'], // com as pernas sobrepostas, o modelo às vezes troca as canelas
  startPose: (m) => Math.abs(m.tilt) < 50 && m.thighUp > 5 && m.thighUp < 75 && m.knee > 60 && m.knee < 140,

  signal: (m) => -m.knee,
  reps: { start: 20, end: 15, minRange: 40 },

  limits: {
    quadril: {
      label: 'Quadril caído com a perna esticada, no máximo', unit: '°', default: 12, min: 5, max: 45, step: 1,
      why: 'Ombro, quadril e joelho em linha. Num teste de ponte com uma perna, perder cerca de 10° já conta como falha (Worst e Henderson, 2026). A folga é escolha deste app.',
    },
    joelho: {
      label: 'Joelho dobrado no fim, no máximo', unit: '°', default: 40, min: 5, max: 70, step: 1,
      why: 'A perna livre estende. 40° é folgado porque o modelo leve lê a perna mais dobrada do que está. Escolha deste app.',
    },
    ...slowLimits,
  },

  progress: (m, L) => (110 - m.knee) / (110 - L.joelho),
  checks: [
    { id: 'quadril', label: 'Quadril no alto', unit: '°', cue: 'Suba o quadril.', evaluate: (rep, L, M) => atMost(rep.atBottom('bend'), L.quadril, M.deg) },
    { id: 'joelho', label: 'Perna esticada', unit: '°', cue: 'Estique mais a perna.', evaluate: (rep, L, M) => atMost(rep.atBottom('knee'), L.joelho, M.deg) },
    slowCheck,
  ],
  setup: [...floorSetup, 'Deite-se de costas, joelhos dobrados e pés no chão. O app começa quando você ficar parado assim, com o quadril embaixo ou já no alto.'],
};
