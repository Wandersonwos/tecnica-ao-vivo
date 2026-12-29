// Critérios comuns às elevações de quadril, filmadas de lado com a pessoa deitada ou apoiada num banco.
// hipBend: 0 = ombro, quadril e joelho em linha; + = quadril dobrado; - = quadril além da linha.
import { atMost, atLeast } from './checks.js';
import { returnLimits, returnCheck, fullReturn } from './bracos.js';

export const bridge = ({ alinhado, voltaMin = 0.5, totalMax = 8, extraLimits = {}, extraChecks = [] }) => ({
  startReason: 'posicaoInicial',
  pullsUp: true,
  signal: (m) => -m.hipBend,
  reps: { start: 12, end: 9, minRange: 18 },
  limits: {
    quadril: { label: 'No alto: quadril dobrado, no máximo', unit: '°', min: 5, max: 45, step: 1, ...alinhado },
    excesso: {
      label: 'No alto: quadril além da linha, no máximo', unit: '°', default: 15, min: 5, max: 40, step: 1,
      why: 'Cerca de 10° a mais é aceito no hip thrust (NSCA, 2011); passar muito disso costuma arquear a lombar. O número é escolha deste app.',
    },
    ...extraLimits,
    voltaMin: { ...returnLimits.voltaMin, default: voltaMin, why: 'O app não cronometra o começo nem o fim da volta. As fontes pedem descida controlada, sem número. Escolha deste app.' },
    totalMax: { ...returnLimits.totalMax, default: totalMax },
  },
  progress: (m, L) => (50 - m.hipBend) / (50 - L.quadril),
  checks: [
    {
      id: 'amplitude', label: 'Quadril no alto', unit: '°',
      evaluate(rep, L, M) {
        const top = atMost(rep.atBottom('hipBend'), L.quadril, M.deg);
        return top.status === 'corrigir' ? { ...top, cue: 'Suba mais o quadril.' } : fullReturn(rep, top, 'Desça até o fim.');
      },
    },
    {
      id: 'excesso', label: 'Sem passar da linha', unit: '°', cue: 'Não suba tanto: não arqueie a lombar.',
      evaluate: (rep, L, M) => atLeast(rep.atBottom('hipBend'), -L.excesso, M.deg),
    },
    ...extraChecks,
    returnCheck,
  ],
});

export const bridgeSetup = [
  'Celular na vertical, baixo, na altura do quadril ou pouco acima, e exatamente de lado.',
  'Afaste-o até caber da cabeça aos pés. Nada pode tapar ombro, quadril, joelho e tornozelo do lado da câmera.',
];
