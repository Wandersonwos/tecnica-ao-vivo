// Agachamento até a caixa ou banco, filmado de lado. Limites: docs/REFERENCIAS.md
import { tempoCheck, tempoLimits } from '../core/checks.js';
import { squatLimits, squatProgress, depthCheck, trunkCheck, shinCheck, heelCheck, sideSetup } from '../core/agachar.js';

export default {
  id: 'agachamento-caixa',
  name: 'Agachamento na caixa',
  machine: 'Dual-Handle Box Squat',
  short: 'Caixa',
  notSeen: 'O app não vê a caixa: não sabe se você encostou nela nem se sentou com força. Também não vê joelhos para dentro nem a lombar.',

  signal: (m) => m.kneeFlexion,
  reps: { start: 22, end: 16, minRange: 40 },

  limits: {
    ...squatLimits({
      coxa: { default: 10, why: 'Coxa paralela ou um pouco acima (EliteFTS). A altura da sua caixa manda: ajuste aqui se ela for mais alta.' },
      tronco: { default: 50, why: 'Não achei medida aberta. Mantém o valor do agachamento com barra.' },
      quadrilSobe: { why: 'Jogar o tronco à frente para levantar é erro comum na caixa (EliteFTS). O número é escolha deste app.' },
      canela: { default: 35, why: 'A canela fica mais vertical que no agachamento comum (Swinton, 2012; só o resumo). O número é escolha deste app.' },
    }),
    ...tempoLimits,
    totalMax: { ...tempoLimits.totalMax, default: 10, why: 'Folga para a pausa na caixa. A pausa não é obrigatória.' },
  },

  progress: squatProgress,
  checks: [
    depthCheck('Desça até a caixa.'), trunkCheck({ drop: 'Não jogue o tronco à frente para levantar.' }),
    shinCheck(), heelCheck(), tempoCheck,
  ],
  setup: [...sideSetup, 'A caixa fica atrás de você e não pode tapar o tornozelo nem o joelho.'],
};
