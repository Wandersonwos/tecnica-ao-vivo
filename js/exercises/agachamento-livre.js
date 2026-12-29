// Agachamento sem carga, filmado de lado. Limites: docs/REFERENCIAS.md
import { tempoCheck, tempoLimits } from '../core/checks.js';
import { squatLimits, squatProgress, depthCheck, trunkCheck, shinCheck, heelCheck, sideSetup } from '../core/agachar.js';

export default {
  id: 'agachamento-livre',
  name: 'Agachamento sem carga',
  machine: 'Bodyweight Squat',
  short: 'Agachamento sem carga',
  notSeen: 'De lado a câmera não vê se os joelhos caem para dentro nem se a lombar arredonda.',

  signal: (m) => m.kneeFlexion,
  reps: { start: 22, end: 16, minRange: 40 },

  limits: {
    ...squatLimits({
      coxa: { default: 10, why: 'Coxa paralela ao chão ou quase (orientação da ACE). Os 10° são escolha deste app.' },
      tronco: { default: 55, why: 'Num estudo com bastão nas costas, médias perto de 47 a 53° no fundo (Legg, 2016). Não há limite de consenso.' },
      canela: { default: 45, why: 'Tornozelo entre 28 e 37° em média (Legg, 2016; Zawadka, 2020), com folga. Joelho passar da ponta do pé é normal.' },
    }),
    ...tempoLimits,
    descidaMin: { ...tempoLimits.descidaMin, default: 0.9, why: 'Escolha deste app: sem carga, aceita descida mais rápida.' },
  },

  progress: squatProgress,
  checks: [depthCheck(), trunkCheck(), shinCheck(), heelCheck(), tempoCheck],
  setup: [...sideSetup, 'Corpo inteiro no quadro, também em pé. Braços à frente são bem-vindos, sem tapar o ombro.'],
};
