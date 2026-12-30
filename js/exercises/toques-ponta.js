// Toques de ponta de pé, deitado de costas (Pilates), filmado de lado. Limites: docs/REFERENCIAS.md
import { legView, slowLimits, slowCheck, floorSetup, atMost } from '../core/pernas.js';

export default {
  id: 'toques-ponta',
  name: 'Toques de ponta de pé, deitado',
  machine: 'Mat Lying Toe Taps',
  spoken: 'Toques de ponta de pé',
  short: 'Toques de ponta',
  notSeen: 'A câmera não vê se a lombar arqueia ou sai do chão. Se isso acontecer, desça menos, mesmo que o app peça mais.',

  ...legView(90),
  startPose: (m) => Math.abs(m.tilt) < 25 && m.thighUp > 60 && m.thighUp < 120 && m.knee > 45 && m.knee < 130,
  reps: { start: 12, end: 9, minRange: 16 },

  limits: {
    pe: {
      label: 'Embaixo: altura máxima do tornozelo', unit: '%', default: 30, min: 0, max: 80, step: 5,
      why: 'Acima do quadril, em % da coxa. A ponta do pé toca o chão (Healthline, 2019). O número é escolha deste app.',
    },
    joelho: {
      label: 'Joelho: mudança máxima', unit: '°', default: 25, min: 10, max: 60, step: 1,
      why: 'O joelho fica dobrado e o movimento vem do quadril. Não achei tolerância publicada: o número é escolha deste app.',
    },
    ...slowLimits,
  },

  progress: (m, L) => (100 - m.foot) / (100 - L.pe),
  checks: [
    {
      id: 'joelho', label: 'Joelho dobrado', unit: '°', cue: 'Mantenha o joelho dobrado, mova só o quadril.',
      evaluate(rep, L, M) {
        const from = rep.atRest('knee'), at = rep.atBottom('knee');
        return atMost(from === null || at === null ? null : Math.abs(at - from), L.joelho, M.deg);
      },
    },
    { id: 'amplitude', label: 'Altura do pé', unit: '%', cue: 'Desça até a ponta do pé tocar o chão.', evaluate: (rep, L) => atMost(rep.atBottom('foot'), L.pe, 12) },
    slowCheck,
  ],
  setup: [...floorSetup, 'Deite-se de costas, coxas na vertical e joelhos dobrados a 90°. O app começa quando você ficar parado assim.'],
};
