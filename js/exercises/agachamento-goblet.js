// Agachamento goblet (carga junto ao peito), filmado de lado. Limites: docs/REFERENCIAS.md
import { tempoCheck, tempoLimits } from '../core/checks.js';
import { squatLimits, squatProgress, depthCheck, trunkCheck, shinCheck, heelCheck, sideSetup } from '../core/agachar.js';

export default {
  id: 'agachamento-goblet',
  name: 'Agachamento goblet',
  machine: 'Handle Goblet Squat',
  short: 'Goblet',
  notSeen: 'De lado a câmera não vê se os joelhos caem para dentro, se a lombar arredonda nem se a carga se afasta do peito.',

  signal: (m) => m.kneeFlexion,
  reps: { start: 22, end: 16, minRange: 40 },

  limits: {
    ...squatLimits({
      coxa: { default: 5, why: 'A ACE pede o quadril abaixo do joelho. O app aceita a coxa perto da paralela.' },
      tronco: { default: 45, why: 'Carga à frente costuma deixar o tronco mais ereto que a barra atrás (Straub, 2024), sem número. 45° é escolha deste app.' },
      canela: { default: 45, why: 'Não achei medida para o goblet. Usa o mesmo valor do agachamento com barra.' },
    }),
    ...tempoLimits,
  },

  progress: squatProgress,
  checks: [depthCheck(), trunkCheck(), shinCheck(), heelCheck(), tempoCheck],
  setup: [...sideSetup, 'Pegue a carga e fique em pé antes de o app dizer "pode começar".'],
};
