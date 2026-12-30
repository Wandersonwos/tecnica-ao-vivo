// Face pull em pé, com corda, filmado de lado. Limites: docs/REFERENCIAS.md
import { atMost, atLeast, armPoints, swingLimit, swingCheck, returnLimits, returnCheck, fullReturn, armSetup } from '../core/bracos.js';

export default {
  id: 'face-pull',
  name: 'Face pull com corda',
  machine: 'Standing Tricep Rope Face Pull (Rear Delts)',
  short: 'Face pull',
  notSeen: 'De lado a câmera não vê se as mãos se separam no fim, a rotação dos braços nem o trabalho das escápulas.',

  overhead: 'descanso', // com a polia alta, os braços esticados parecem o sinal
  points: armPoints,
  rigid: ['trunk', 'thigh'],
  words: ['puxada', 'volta'],
  startPose: (m) => m.kneeFlexion < 60 && Math.abs(m.trunk) < 35 && m.reach > 75 && m.lift > -50,
  startReason: 'posicaoInicial',

  signal: (m) => -m.reach,
  reps: { start: 16, end: 12, minRange: 25 },

  limits: {
    maos: {
      label: 'Fim: mão à frente do ombro, no máximo', unit: '%', default: 45, min: 0, max: 80, step: 5,
      why: 'Em % do comprimento da coxa. A orientação é trazer a corda até o rosto. O número é escolha deste app.',
    },
    alturaMao: {
      label: 'Fim: altura mínima da mão em relação ao ombro', unit: '%', default: 0, min: -40, max: 40, step: 5,
      why: '0 é a altura do ombro. Puxar para o rosto, não para o peito. O número é escolha deste app.',
    },
    alturaCotovelo: {
      label: 'Fim: cotovelo abaixo do ombro, no máximo', unit: '%', default: 30, min: 0, max: 70, step: 5,
      why: 'Cotovelos altos, perto da altura dos ombros. O número é escolha deste app.',
    },
    ...swingLimit(15, 'O tronco deve ficar parado. Não achei tolerância publicada: o número é escolha deste app.'),
    ...returnLimits,
  },

  progress: (m, L) => (115 - m.reach) / (115 - L.maos),
  checks: [
    swingCheck('Não puxe com o corpo.'),
    {
      id: 'amplitude', label: 'Amplitude', unit: '%',
      evaluate(rep, L) {
        const end = atMost(rep.atBottom('reach'), L.maos, 12);
        return end.status === 'corrigir' ? { ...end, cue: 'Puxe mais, até o rosto.' } : fullReturn(rep, end, 'Estenda os braços na volta.');
      },
    },
    {
      id: 'altura', label: 'Altura da mão', unit: '%', cue: 'Puxe para o rosto, não para o peito.',
      evaluate: (rep, L) => atLeast(rep.atBottom('lift'), L.alturaMao, 12),
    },
    {
      id: 'cotovelo', label: 'Altura do cotovelo', unit: '%', cue: 'Cotovelos mais altos.',
      evaluate: (rep, L) => atLeast(rep.atBottom('elbowLift'), -L.alturaCotovelo, 12),
    },
    returnCheck,
  ],
  setup: [...armSetup, 'Fique de frente para a máquina, com a corda e os braços esticados à frente. O app começa quando você ficar parado assim.'],
};
