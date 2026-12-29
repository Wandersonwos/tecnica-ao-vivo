// Remada curvada com barra ou manoplas, filmada de lado. Limites: docs/REFERENCIAS.md
import { atMost, atLeast, armMargin, swingLimit, swingCheck, returnLimits, returnCheck, fullReturn, armSetup } from '../core/bracos.js';

export default {
  id: 'remada-curvada',
  name: 'Remada curvada',
  machine: 'Barbell Bent Over Row · Dual-Handle Bent-Over Row',
  short: 'Remada',
  notSeen: 'A câmera não vê se a lombar arredonda, se as escápulas se juntam nem se um lado puxa mais que o outro.',

  // O punho some atrás do corpo no alto, e nenhum critério precisa dele.
  points: ['shoulder', 'elbow', 'hip', 'knee'],
  rigid: ['trunk', 'thigh'], // os cotovelos podem abrir, e aí o braço parece encolher na imagem
  startPose: (m) => m.trunk > 20 && m.trunk < 100 && m.elbowFlexion < 50 && m.shoulderFlexion > 15,
  startReason: 'posicaoInicial',
  pullsUp: true,

  // O braço vai de pendurado, à frente do tronco, até passar por ele.
  signal: (m) => -m.shoulderFlexion,
  reps: { start: 14, end: 11, minRange: 24 },
  // Levantar-se com a carga também alinha o braço ao tronco, mas sem dobrar o cotovelo.
  // Se o punho não foi visto em algum quadro, não dá para recusar: conta.
  counts(rep) {
    if (rep.good.some((s) => s.m.elbowFlexion === null)) return true;
    return rep.max('elbowFlexion') - rep.atRest('elbowFlexion') >= 25;
  },

  limits: {
    braco: {
      label: 'Amplitude: braço à frente do tronco no alto, no máximo', unit: '°', default: 5, min: -40, max: 30, step: 1,
      why: '0° é o braço alinhado com o tronco; negativo é o cotovelo atrás dele. A ACE pede puxar até o abdome, sem ângulo. O número é escolha deste app.',
    },
    inclinacao: {
      label: 'Tronco: inclinação mínima', unit: '°', default: 30, min: 10, max: 80, step: 1,
      why: 'As orientações de treino variam de 30 a 45° a partir da vertical. O app aceita também mais inclinado.',
    },
    ...swingLimit(15, 'Levantar o tronco durante a puxada é o erro mais citado. Não achei tolerância publicada: o número é escolha deste app.'),
    ...returnLimits,
  },

  progress: (m, L) => (60 - m.shoulderFlexion) / (60 - L.braco),
  checks: [
    {
      id: 'inclinacao', label: 'Inclinação', unit: '°', cue: 'Incline mais o tronco.',
      evaluate: (rep, L, M) => atLeast(rep.atRest('trunk'), L.inclinacao, M.deg),
    },
    swingCheck('Não levante o tronco para puxar.'),
    {
      id: 'amplitude', label: 'Amplitude', unit: '°',
      evaluate(rep, L, M) {
        const pull = atMost(rep.atBottom('shoulderFlexion'), L.braco, armMargin(M));
        return pull.status === 'corrigir' ? { ...pull, cue: 'Puxe mais, até o abdome.' } : fullReturn(rep, pull, 'Estenda os braços embaixo.');
      },
    },
    returnCheck,
  ],
  setup: [...armSetup, 'Pegue a carga, incline o tronco e deixe os braços esticados. O app começa quando você ficar parado assim.'],
};
