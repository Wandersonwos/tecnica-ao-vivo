// Agachamento com barra atrás, filmado de lado.
// Fontes e raciocínio de cada limite: docs/REFERENCIAS.md
import { tempoCheck, tempoLimits } from '../core/checks.js';
import { squatProgress, depthCheck, trunkCheck, shinCheck, heelCheck } from '../core/agachar.js';

export default {
  id: 'agachamento-barra-atras',
  name: 'Agachamento com barra atrás',
  machine: 'Barbell Squat',
  short: 'Agachamento',
  notSeen: 'De lado a câmera não vê se os joelhos caem para dentro nem se a lombar arredonda.',

  // Sinal que cresce na descida, em graus acima da posição em pé.
  signal: (m) => m.kneeFlexion,
  reps: { start: 22, end: 16, minRange: 40 },

  limits: {
    coxa: {
      label: 'Amplitude: coxa acima da paralela, no máximo', unit: '°', default: 5, min: -20, max: 40, step: 1,
      why: '0° é a linha quadril–joelho paralela ao chão (Myer, 2014: coxa ao menos paralela). Negativo exige mais fundo.',
    },
    tronco: {
      label: 'Tronco: inclinação máxima', unit: '°', default: 50, min: 20, max: 75, step: 1,
      why: 'Não há limite universal: fêmur longo e barra baixa pedem mais inclinação. Ajuste pelas suas séries boas.',
    },
    quadrilSobe: {
      label: 'Subida: tronco pode cair mais, no máximo', unit: '°', default: 10, min: 3, max: 25, step: 1,
      why: 'Se o quadril sobe antes dos ombros, o tronco deita no começo da subida (Myer, 2014).',
    },
    canela: {
      label: 'Joelhos: avanço máximo (inclinação da canela)', unit: '°', default: 45, min: 20, max: 60, step: 1,
      why: 'Joelho passar da ponta do pé é normal. 45° é perto da média de dorsiflexão + 1 desvio-padrão (38,5 ± 5,9°).',
    },
    calcanhar: {
      label: 'Calcanhar: elevação máxima', unit: '°', default: 12, min: 5, max: 30, step: 1,
      why: 'O pé deve ficar inteiro no chão (Myer, 2014). Só vale se o tornozelo também subir; senão, o app não avalia.',
    },
    ...tempoLimits,
  },

  progress: squatProgress,

  // A ordem é a prioridade da correção falada.
  checks: [depthCheck(), trunkCheck(), shinCheck(), heelCheck(), tempoCheck],

  setup: [
    'Celular na vertical, a uns 3 m de você. A altura não precisa ser exata; importa não o inclinar mais que uns 15°. Se precisar inclinar, deixe-o mais baixo.',
    'Câmera exatamente de lado, do lado em que os cabos e o braço da máquina menos tapam você.',
    'Dos ombros aos pés, tudo no quadro, também em pé. O app diz para que lado ajustar.',
  ],
};
