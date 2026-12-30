// Critérios comuns às puxadas altas (de cima para baixo), filmadas de lado.
import { atMost, atLeast } from './checks.js';
import { armMargin, armPoints, swingLimit, swingCheck, returnLimits, returnCheck, fullReturn } from './bracos.js';

export const pulldown = {
  points: armPoints,
  rigid: ['thigh'], // com os braços erguidos o ombro sobe e o tronco parece mais comprido
  startReason: 'posicaoInicial',
  overhead: 'descanso',

  signal: (m) => -m.lift,
  reps: { start: 16, end: 12, minRange: 28 },

  limits: {
    maos: {
      label: 'Embaixo: mão acima do ombro, no máximo', unit: '%', default: 20, min: -30, max: 60, step: 5,
      why: 'Em % do comprimento da coxa. As fontes vão de logo abaixo do queixo (PureGym) até o alto do peito (ACE, NASM). O número é escolha deste app.',
    },
    encosto: {
      label: 'Tronco: inclinação máxima para trás', unit: '°', default: 30, min: 5, max: 50, step: 1,
      why: 'No máximo 30° (ACE, puxada sentada). Ajoelhado não achei valor e usei o mesmo.',
    },
    ...swingLimit(15, 'A ACE pede para não inclinar mais durante a puxada, sem número. 15° é escolha deste app.'),
    extensao: {
      label: 'Em cima: flexão máxima do cotovelo', unit: '°', default: 30, min: 10, max: 70, step: 1,
      why: 'Voltar até esticar os braços (ACE). A folga é escolha deste app.',
    },
    ...returnLimits,
  },

  progress: (m, L) => (95 - m.lift) / (95 - L.maos),
  checks: [
    swingCheck('Não puxe com o corpo.'),
    {
      id: 'encosto', label: 'Inclinação para trás', unit: '°', cue: 'Incline menos o tronco para trás.',
      evaluate: (rep, L, M) => atLeast(rep.min('trunk'), -L.encosto, M.deg),
    },
    {
      id: 'amplitude', label: 'Amplitude', unit: '%', cue: 'Puxe mais, até o alto do peito.',
      evaluate: (rep, L) => atMost(rep.atBottom('lift'), L.maos, 12),
    },
    {
      id: 'extensao', label: 'Extensão', unit: '°',
      evaluate: (rep, L, M) => fullReturn(rep, atMost(rep.atRest('elbowFlexion'), L.extensao, armMargin(M)), 'Deixe os braços esticarem em cima.'),
    },
    returnCheck,
  ],
};
