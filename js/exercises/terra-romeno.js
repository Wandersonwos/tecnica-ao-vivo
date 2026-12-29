// Levantamento terra romeno com barra, filmado de lado.
// Fontes e raciocínio de cada limite: docs/REFERENCIAS.md
import { atMost, atLeast, tempoCheck, tempoLimits } from '../core/checks.js';

export default {
  id: 'terra-romeno',
  name: 'Levantamento terra romeno',
  machine: 'Barbell Romanian Deadlift · Dual-Handle Romanian Deadlift',
  short: 'Terra romeno',
  notSeen: 'O modelo não tem pontos na coluna: o app não consegue dizer se a lombar arredondou.',

  signal: (m) => m.hipFlexion,
  reps: { start: 22, end: 16, minRange: 32 },

  limits: {
    quadril: {
      label: 'Amplitude: flexão mínima do quadril', unit: '°', default: 65, min: 40, max: 110, step: 1,
      why: 'Média de 80 ± 16° descendo até o chão (Lee, 2018); parar logo abaixo do joelho pede um pouco menos.',
    },
    tronco: {
      label: 'Tronco: inclinação máxima', unit: '°', default: 90, min: 50, max: 110, step: 1,
      why: '90° é o tronco horizontal. Limite prudente deste app, não um valor medido em estudo.',
    },
    joelhoMax: {
      label: 'Joelhos: flexão máxima', unit: '°', default: 40, min: 20, max: 70, step: 1,
      why: 'O terra romeno é descrito com 15 a 33° (Lee, 2018). Muito acima disso vira agachamento.',
    },
    joelhoMin: {
      label: 'Joelhos: flexão mínima no fundo', unit: '°', default: 10, min: 0, max: 25, step: 1,
      why: 'Cerca de 15°, menos uma folga porque a câmera tende a subestimar o joelho.',
    },
    ...tempoLimits,
  },

  progress: (m, L) => m.hipFlexion / L.quadril,

  checks: [
    {
      id: 'joelhos', label: 'Joelhos', unit: '°',
      evaluate(rep, L, M) {
        const bent = atMost(rep.max('kneeFlexion'), L.joelhoMax, M.deg);
        const straight = atLeast(rep.atBottom('kneeFlexion'), L.joelhoMin, M.deg);
        if (bent.status === 'corrigir') return { ...bent, cue: 'Dobre menos os joelhos. Leve o quadril para trás.' };
        if (straight.status !== 'ok') return { ...straight, cue: 'Destrave um pouco os joelhos.' };
        return bent;
      },
    },
    {
      id: 'tronco', label: 'Tronco', unit: '°', cue: 'Não desça tanto o tronco.',
      evaluate: (rep, L, M) => atMost(rep.max('trunk'), L.tronco, M.deg),
    },
    {
      id: 'amplitude', label: 'Amplitude', unit: '°', cue: 'Leve o quadril mais para trás e desça mais.',
      evaluate(rep, L, M) {
        const depth = atLeast(rep.atBottom('hipFlexion'), L.quadril, M.deg);
        // Voltou a descer sem ficar em pé.
        if (depth.status !== 'corrigir' && rep.topIncomplete) {
          return { ...depth, status: 'corrigir', cue: 'Estenda o quadril até ficar em pé.' };
        }
        return depth;
      },
    },
    tempoCheck,
  ],

  setup: [
    'Celular na vertical, a uns 3 m de você. A altura não precisa ser exata; importa não o inclinar mais que uns 15°. Se precisar inclinar, deixe-o mais baixo.',
    'Câmera exatamente de lado, do lado em que os cabos e o braço da máquina menos tapam você.',
    'Pegue a barra e fique em pé antes de o app dizer "pode começar".',
  ],
};
