// Bird dog, de quatro, filmado de lado. Limites: docs/REFERENCIAS.md
import { legView, slowLimits, slowCheck, tiltLimit, tiltCheck, floorSetup, atMost, atLeast } from '../core/pernas.js';

export default {
  id: 'bird-dog',
  name: 'Perdigueiro (bird dog)',
  machine: 'Bird Dog',
  spoken: 'Perdigueiro',
  short: 'Perdigueiro',
  notSeen: 'A câmera não vê a lombar afundar nem o quadril girar. Também não avalia os braços.',

  ...legView(-90),
  pullsUp: true,
  startPose: (m) => Math.abs(m.tilt) < 35 && m.thighUp < -60 && m.thighUp > -120 && m.knee > 55 && m.knee < 125,
  reps: { start: 15, end: 12, minRange: 25 },

  limits: {
    altura: {
      label: 'No alto: perna abaixo da horizontal, no máximo', unit: '°', default: 20, min: 5, max: 60, step: 1,
      why: 'Braço e perna sobem até perto da linha do chão, só até onde a lombar aguenta (ACE). A folga é escolha deste app.',
    },
    excesso: {
      label: 'No alto: perna acima da horizontal, no máximo', unit: '°', default: 12, min: 3, max: 40, step: 1,
      why: 'Subir além da horizontal costuma vir da lombar. O número é escolha deste app.',
    },
    joelho: { label: 'No alto: joelho dobrado, no máximo', unit: '°', default: 25, min: 5, max: 70, step: 1, why: 'A perna fica esticada. A folga é escolha deste app.' },
    ...tiltLimit(12, 'O tronco fica parado enquanto a perna sobe (ACE). Não achei tolerância publicada: o número é escolha deste app.'),
    ...slowLimits,
  },

  progress: (m, L) => (90 + m.legUp) / (90 - L.altura),
  checks: [
    {
      id: 'amplitude', label: 'Altura da perna', unit: '°',
      evaluate(rep, L, M) {
        const at = rep.atBottom('legUp'), high = atMost(at, L.excesso, M.deg);
        return high.status === 'ok' ? { ...atLeast(at, -L.altura, M.deg), cue: 'Suba mais a perna, até a linha do corpo.' }
          : { ...high, cue: 'Não suba tanto a perna: a lombar arqueia.' };
      },
    },
    { id: 'joelho', label: 'Perna esticada', unit: '°', cue: 'Estique mais a perna.', evaluate: (rep, L, M) => atMost(rep.atBottom('knee'), L.joelho, M.deg) },
    tiltCheck('Mantenha o tronco parado.'),
    slowCheck,
  ],
  setup: [...floorSetup, 'Fique de quatro, mãos embaixo dos ombros e joelhos embaixo dos quadris. O app começa quando você ficar parado assim.'],
};
