// Abdominal sentado com corda, filmado de lado. Limites: docs/REFERENCIAS.md
import { atLeast } from '../core/checks.js';
import { returnLimits, returnCheck, fullReturn, armSetup } from '../core/bracos.js';

export default {
  id: 'abdominal-sentado',
  name: 'Abdominal sentado com corda',
  machine: 'Seated Tricep Rope Crunch',
  spoken: 'Abdominal sentado com corda',
  short: 'Abdominal sentado',
  notSeen: 'A câmera não vê a coluna: não sabe se você enrola o tronco ou só dobra o quadril, que é o erro principal. Também não avalia se os braços puxam a corda.',

  points: ['shoulder', 'elbow', 'hip', 'knee'], // o punho some junto à cabeça
  rigid: ['thigh'], // ao enrolar, a linha ombro–quadril encurta de verdade
  startPose: (m) => m.thigh < 40 && m.trunk > -25 && m.trunk < 30 && m.elbowLift > -45,
  startReason: 'posicaoInicial',

  signal: (m) => m.trunk,
  reps: { start: 12, end: 9, minRange: 14 },

  limits: {
    descida: {
      label: 'Inclinação mínima, a partir do início', unit: '°', default: 30, min: 10, max: 70, step: 1,
      why: 'Não achei amplitude medida nem recomendada em graus. 30° é escolha deste app: ajuste ao que você faz bem.',
    },
    ...returnLimits,
  },

  progress: (m, L) => (m.trunk - 5) / L.descida,
  checks: [
    {
      id: 'amplitude', label: 'Amplitude', unit: '°',
      evaluate(rep, L, M) {
        const from = rep.atRest('trunk'), to = rep.atBottom('trunk');
        const range = atLeast(from === null || to === null ? null : to - from, L.descida, M.deg);
        return range.status === 'corrigir' ? { ...range, cue: 'Desça mais, cotovelos em direção às coxas.' } : fullReturn(rep, range, 'Suba até o início.');
      },
    },
    returnCheck,
  ],
  setup: [...armSetup, 'Sente-se com a corda ao lado da cabeça e o tronco reto. O app começa quando você ficar parado assim.'],
};
