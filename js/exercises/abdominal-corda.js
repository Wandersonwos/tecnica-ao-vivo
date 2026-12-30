// Abdominal ajoelhado com corda, filmado de lado. Limites: docs/REFERENCIAS.md
import { atMost, atLeast } from '../core/checks.js';
import { returnLimits, returnCheck, fullReturn, armSetup } from '../core/bracos.js';
import { facingKneeling } from '../core/geometry.js';

export default {
  id: 'abdominal-corda',
  name: 'Abdominal ajoelhado com corda',
  machine: 'Kneeling Tricep Rope Crunch',
  short: 'Abdominal na corda',
  notSeen: 'A câmera não vê a coluna: não sabe se você enrola o tronco ou só dobra o quadril. Também não avalia se os braços puxam a corda.',

  points: ['shoulder', 'elbow', 'hip', 'knee'], // o punho some junto à cabeça
  rigid: ['thigh'], // ao enrolar, a linha ombro–quadril encurta de verdade
  facing: facingKneeling,
  startPose: (m) => m.kneeFlexion > 50 && m.thigh > 55 && m.trunk > -20 && m.trunk < 45 && m.elbowLift > -45,
  startReason: 'posicaoInicial',

  signal: (m) => m.trunk,
  reps: { start: 12, end: 9, minRange: 16 },

  limits: {
    descida: {
      label: 'Embaixo: inclinação mínima do tronco', unit: '°', default: 55, min: 25, max: 100, step: 1,
      why: 'A orientação é levar os cotovelos até perto das coxas, sem ângulo. 55° a partir da vertical é escolha deste app.',
    },
    quadril: {
      label: 'Quadril: recuo máximo (inclinação da coxa)', unit: '°', default: 15, min: 5, max: 45, step: 1,
      why: 'O quadril fica parado, sem sentar nos calcanhares (Breaking Muscle, 2022). O número é escolha deste app.',
    },
    ...returnLimits,
  },

  progress: (m, L) => (m.trunk - 10) / (L.descida - 10),
  checks: [
    {
      id: 'quadril', label: 'Quadril parado', unit: '°', cue: 'Não sente nos calcanhares.',
      evaluate(rep, L, M) {
        const from = rep.atRest('thigh'), low = rep.min('thigh');
        return atMost(from === null || low === null ? null : from - low, L.quadril, M.deg);
      },
    },
    {
      id: 'amplitude', label: 'Amplitude', unit: '°',
      evaluate(rep, L, M) {
        const low = atLeast(rep.atBottom('trunk'), L.descida, M.deg);
        return low.status === 'corrigir' ? { ...low, cue: 'Desça mais, cotovelos em direção às coxas.' } : fullReturn(rep, low, 'Suba até o início.');
      },
    },
    returnCheck,
  ],
  setup: [...armSetup, 'Ajoelhe-se com o quadril alto e a corda ao lado da cabeça. O app começa quando você ficar parado assim.'],
};
