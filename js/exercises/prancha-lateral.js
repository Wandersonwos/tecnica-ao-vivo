// Prancha lateral com os joelhos no chão, filmada de frente. Limites: docs/REFERENCIAS.md
import { atMost } from '../core/checks.js';
import { lyingView } from '../core/deitado.js';

export default {
  id: 'prancha-lateral',
  name: 'Prancha lateral com joelhos',
  machine: 'Mat Side Knee Plank',
  spoken: 'Prancha lateral com joelhos',
  short: 'Prancha lateral',
  notSeen: 'A câmera não vê se o quadril vai para trás nem se o corpo roda um pouco.',

  ...lyingView,
  points: ['shoulder', 'hip', 'knee'],
  low: ['shoulder', 'elbow', 'hip', 'knee'],
  visibility: { knee: 0.4 }, // os joelhos dobram para trás e o modelo desconfia deles mesmo quando acerta
  startPose: (m) => m.tilt > 5 && m.tilt < 50 && Math.abs(m.sag) < 35 && m.elbowOff < 50,
  startReason: 'posicaoPranchaLateral',
  hold: { inPose: (m) => m.tilt > 2 && m.tilt < 65 && Math.abs(m.sag) < 70 && m.elbowOff < 65 },

  limits: {
    caido: {
      label: 'Quadril caído: dobra máxima', unit: '°', default: 12, min: 3, max: 35, step: 1,
      why: 'Quadril elevado, corpo em linha do ombro ao joelho (ACE). Não achei tolerância publicada: o número é escolha deste app.',
    },
    alto: { label: 'Quadril alto: dobra máxima', unit: '°', default: 15, min: 5, max: 45, step: 1, why: 'O número é escolha deste app.' },
    cotovelo: {
      label: 'Cotovelo: distância máxima da vertical do ombro', unit: '°', default: 20, min: 5, max: 45, step: 1,
      why: 'Cotovelo embaixo do ombro (ACE). A folga é escolha deste app.',
    },
  },

  checks: [
    { id: 'caido', label: 'Quadril caído', unit: '°', cue: 'Suba o quadril.', evaluate: (m, L, M) => atMost(part(m.sag), L.caido, M.deg) },
    { id: 'alto', label: 'Quadril alto', unit: '°', cue: 'Abaixe o quadril.', evaluate: (m, L, M) => atMost(part(-m.sag), L.alto, M.deg) },
    { id: 'cotovelo', label: 'Cotovelo', unit: '°', cue: 'Cotovelo embaixo do ombro.', evaluate: (m, L, M) => atMost(m.elbowOff, L.cotovelo, M.deg) },
  ],
  setup: [
    'Celular baixo e na horizontal. Fique com a frente do corpo virada para ele: aqui não é de perfil.',
    'Precisam aparecer os dois ombros, os quadris, os joelhos e o cotovelo de apoio.',
    'Apoie o antebraço e os joelhos e suba o quadril. O tempo começa quando você ficar parado assim.',
  ],
};
/** Só o desvio para um dos lados; o que não foi visto não vira zero. */
const part = (v) => (Number.isFinite(v) ? Math.max(0, v) : null);
