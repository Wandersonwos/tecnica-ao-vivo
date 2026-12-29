// Agachamento com barra atrás, filmado de lado.
// Fontes e raciocínio de cada limite: docs/REFERENCIAS.md
import { atMost, tempoCheck, tempoLimits } from '../core/checks.js';

export default {
  id: 'agachamento-barra-atras',
  name: 'Agachamento com barra atrás',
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

  /** 0 em pé, 1 quando atinge a amplitude pedida. */
  progress: (m, L) => (90 - m.thigh) / (90 - L.coxa),

  // A ordem é a prioridade da correção falada.
  checks: [
    {
      id: 'amplitude', label: 'Amplitude', unit: '°', cue: 'Desça mais.',
      evaluate: (rep, L, M) => atMost(rep.atBottom('thigh'), L.coxa, M.deg),
    },
    {
      id: 'tronco', label: 'Tronco', unit: '°',
      evaluate(rep, L, M) {
        const lean = atMost(rep.max('trunk'), L.tronco, M.deg);
        const bottom = rep.atBottom('trunk');
        const peak = rep.max('trunk', rep.bottomEnd, rep.bottomEnd + rep.ascent * 0.6);
        const drop = atMost(bottom === null || peak === null ? null : peak - bottom, L.quadrilSobe, M.deg);
        if (drop.status === 'corrigir') return { ...drop, cue: 'Suba o peito junto com o quadril.' };
        if (lean.status === 'ok' && drop.status !== 'ok') return drop;
        return { ...lean, cue: 'Peito mais alto.' };
      },
    },
    {
      id: 'joelhos', label: 'Joelhos', unit: '°', cue: 'Leve o quadril mais para trás.',
      evaluate: (rep, L, M) => atMost(rep.max('tibia'), L.canela, M.deg),
    },
    {
      id: 'calcanhar', label: 'Calcanhar', unit: '°', cue: 'Mantenha o calcanhar no chão.', optional: true,
      evaluate: (rep, L, M) => atMost(rep.heelRise(L.calcanhar), L.calcanhar, M.deg),
    },
    tempoCheck,
  ],

  setup: [
    'Celular na vertical, a uns 3 m de você. A altura não precisa ser exata; importa não o inclinar mais que uns 15°. Se precisar inclinar, deixe-o mais baixo.',
    'Câmera exatamente de lado, do lado em que os cabos e o braço da máquina menos tapam você.',
    'Dos ombros aos pés, tudo no quadro, também em pé. O app diz para que lado ajustar.',
  ],
};
