// Elevação lateral em pé, com manoplas, filmada de frente. Limites: docs/REFERENCIAS.md
import { atMost, atLeast, armMargin, returnLimits, returnCheck, fullReturn } from '../core/bracos.js';

export default {
  id: 'elevacao-lateral',
  name: 'Elevação lateral',
  machine: 'Standing Dual-Handle Lateral Raise',
  short: 'Elevação lateral',
  notSeen: 'De frente a câmera não vê o tronco balançar para a frente e para trás, quanto os cotovelos dobram nem se os ombros sobem em direção às orelhas.',

  view: 'frente',
  points: ['shoulder', 'elbow', 'hip'],
  pullsUp: true,
  startPose: (m) => m.abdL < 40 && m.abdR < 40,
  startReason: 'posicaoFrente',

  signal: (m) => m.abd,
  reps: { start: 15, end: 12, minRange: 25 },

  limits: {
    altura: {
      label: 'Em cima: abertura mínima do braço', unit: '°', default: 75, min: 40, max: 95, step: 1,
      why: '90° é a altura do ombro, usada num estudo (Coratella, 2020). A folga de 15° é escolha deste app.',
    },
    alturaMax: {
      label: 'Em cima: abertura máxima do braço', unit: '°', default: 100, min: 85, max: 150, step: 1,
      why: 'Passar de 90° foi associado a sinais de impacto no ombro num estudo com praticantes de musculação; é associação, não prova. A folga é escolha deste app.',
    },
    diferenca: {
      label: 'Diferença máxima entre os braços', unit: '°', default: 15, min: 5, max: 40, step: 1,
      why: 'Não achei tolerância publicada: o número é escolha deste app.',
    },
    lado: {
      label: 'Tronco: inclinação máxima para o lado', unit: '°', default: 8, min: 3, max: 25, step: 1,
      why: 'O tronco deve ficar parado. O número é escolha deste app.',
    },
    ...returnLimits,
  },

  progress: (m, L) => (m.abd - 15) / (L.altura - 15),
  checks: [
    {
      id: 'lado', label: 'Tronco parado', unit: '°', cue: 'Não incline o corpo para o lado.',
      evaluate(rep, L, M) {
        const [from, max, min] = [rep.atRest('lean'), rep.max('lean'), rep.min('lean')];
        return atMost([from, max, min].includes(null) ? null : Math.max(max - from, from - min), L.lado, M.deg);
      },
    },
    {
      id: 'amplitude', label: 'Altura dos braços', unit: '°',
      evaluate(rep, L, M) {
        const top = rep.atBottom('abd'), high = atMost(top, L.alturaMax, armMargin(M));
        if (high.status !== 'ok') return { ...high, cue: 'Não passe da altura dos ombros.' };
        const low = atLeast(top, L.altura, armMargin(M));
        return low.status === 'corrigir' ? { ...low, cue: 'Suba mais, até a altura dos ombros.' } : fullReturn(rep, low, 'Desça os braços até o fim.');
      },
    },
    {
      id: 'iguais', label: 'Braços iguais', unit: '°', cue: 'Suba os dois braços juntos.',
      evaluate: (rep, L, M) => atMost(rep.atBottom('uneven'), L.diferenca, M.deg),
    },
    returnCheck,
  ],
  setup: [
    'Fique de frente para o celular, ou de costas. Aqui não é de lado.',
    'Precisam aparecer a cabeça, os cotovelos com os braços abertos e o quadril. Pernas, pés e mãos podem ficar fora.',
    'Se os cotovelos saírem da imagem, afaste-se um pouco ou deite o celular na horizontal.',
    'Comece com os braços ao lado do corpo. O app começa quando você ficar parado assim.',
  ],
};
