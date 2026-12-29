// Agachamento com passada: pé de trás no chão (split squat) ou elevado (búlgaro).
// Mede a perna da frente. Limites: docs/REFERENCIAS.md
import { tempoCheck, tempoLimits } from '../core/checks.js';
import { squatLimits, squatProgress, depthCheck, trunkCheck, shinCheck, heelCheck, sideSetup } from '../core/agachar.js';

export default {
  id: 'agachamento-passada',
  name: 'Agachamento com passada (split squat ou búlgaro)',
  machine: 'Dual-Handle Split Squat',
  spoken: 'Agachamento com passada',
  short: 'Passada',
  notSeen: 'Só a perna da frente é avaliada. O app não vê joelho para dentro, quadril torto, lombar nem a perna de trás.',

  split: true, // mede a perna da frente e pede uma passada
  startPose: (m) => m.kneeFlexion < 40 && m.trunk < 35 && m.trunk > -20,
  startReason: 'fiqueNaPassada',

  signal: (m) => m.kneeFlexion,
  reps: { start: 22, end: 16, minRange: 35 },

  limits: {
    ...squatLimits({
      coxa: { default: 10, why: 'Coxa da frente paralela ao chão (Song, 2023: joelho perto de 95 a 104°). Os 10° são folga deste app.' },
      tronco: { default: 40, why: 'Ereto e inclinado são variações válidas (Arakawa, 2025; só o resumo). 40° é escolha deste app.' },
      canela: { default: 35, why: 'Média de cerca de 14° com passo curto e quase vertical com passo longo (Song, 2023). O limite é folgado de propósito.' },
    }),
    ...tempoLimits,
  },

  progress: squatProgress,
  checks: [
    depthCheck(), trunkCheck({ drop: 'Suba com o tronco firme.' }),
    shinCheck('Dê um passo mais longo.', 'Joelho da frente'), heelCheck('Mantenha o calcanhar da frente no chão.'), tempoCheck,
  ],
  setup: [
    ...sideSetup,
    'Já na passada, com a perna da frente do lado da câmera. Fique em cima, parado, antes de começar.',
    'Faça uma série para cada perna. Se trocar de perna no meio, vire-se e espere o "pode começar".',
  ],
};
