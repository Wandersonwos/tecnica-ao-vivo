// Dead bug, deitado de costas, filmado de lado. Limites: docs/REFERENCIAS.md
import { legView, slowLimits, slowCheck, floorSetup, atMost } from '../core/pernas.js';

export default {
  id: 'dead-bug',
  name: 'Inseto morto (dead bug)',
  machine: 'Dead Bug',
  spoken: 'Inseto morto',
  short: 'Inseto morto',
  notSeen: 'A câmera não vê se a lombar sai do chão, que é o principal neste exercício: cuide disso você. Também não avalia os braços.',

  ...legView(90),
  startPose: (m) => Math.abs(m.tilt) < 25 && m.thighUp > 60 && m.thighUp < 120 && m.knee > 45 && m.knee < 130,
  reps: { start: 15, end: 12, minRange: 25 },

  limits: {
    altura: {
      label: 'Fim: altura máxima da perna', unit: '°', default: 35, min: 5, max: 70, step: 1,
      why: 'Linha do quadril ao tornozelo, a partir do chão. A NASM pede parar perto do chão. 35° é folgado de propósito, escolha deste app: descer menos é o certo se a lombar levantar.',
    },
    joelho: {
      label: 'Fim: joelho dobrado, no máximo', unit: '°', default: 35, min: 5, max: 80, step: 1,
      why: 'A perna estende no fim (NASM). A folga é escolha deste app.',
    },
    ...slowLimits,
  },

  progress: (m, L) => (90 - m.legUp) / (90 - L.altura),
  checks: [
    {
      id: 'amplitude', label: 'Altura da perna', unit: '°', cue: 'Desça mais a perna, sem tirar a lombar do chão.',
      evaluate: (rep, L, M) => atMost(rep.atBottom('legUp'), L.altura, M.deg),
    },
    { id: 'joelho', label: 'Perna esticada', unit: '°', cue: 'Estique mais a perna.', evaluate: (rep, L, M) => atMost(rep.atBottom('knee'), L.joelho, M.deg) },
    slowCheck,
  ],
  setup: [...floorSetup, 'Deite-se de costas, braços para cima, quadris e joelhos a 90°. O app começa quando você ficar parado assim.'],
};
