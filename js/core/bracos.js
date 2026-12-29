// Critérios comuns aos exercícios de braço e costas filmados de lado.
// Balanço e desvio são medidos a partir da posição inicial da própria repetição, não de um ângulo fixo.
import { atMost, atLeast } from './checks.js';

/** Nos braços o modelo erra mais (até uns 12° no teste com manequim), por isso a margem é maior. */
export const armMargin = (M) => M.deg + 5;

export const armPoints = ['shoulder', 'elbow', 'wrist', 'hip', 'knee'];

/** Maior afastamento da medida em relação ao começo da repetição. null se não foi vista. */
function drift(rep, key) {
  const from = rep.atRest(key), max = rep.max(key), min = rep.min(key);
  return [from, max, min].includes(null) ? null : Math.max(max - from, from - min);
}

export const swingLimit = (value, why) => ({
  balanco: { label: 'Tronco: balanço máximo', unit: '°', default: value, min: 5, max: 40, step: 1, why },
});
export const swingCheck = (cue = 'Não balance o tronco.') => ({
  id: 'tronco', label: 'Balanço do tronco', unit: '°', cue,
  evaluate: (rep, L, M) => atMost(drift(rep, 'trunk'), L.balanco, M.deg),
});

export const elbowStillLimit = {
  cotovelo: {
    label: 'Cotovelo: desvio máximo do braço', unit: '°', default: 25, min: 10, max: 60, step: 1,
    why: 'O braço fica junto ao tronco e só o antebraço se move. Não achei tolerância publicada: o número é escolha deste app.',
  },
};
export const elbowStillCheck = {
  id: 'cotovelo', label: 'Cotovelo parado', unit: '°', cue: 'Cotovelos parados, junto ao corpo.',
  evaluate: (rep, L, M) => atMost(drift(rep, 'shoulderFlexion'), L.cotovelo, armMargin(M)),
};

/** Ritmo: aqui o que importa é controlar a volta. */
export const returnLimits = {
  voltaMin: {
    label: 'Volta: tempo mínimo do trecho principal', unit: 's', default: 0.7, min: 0.2, max: 3, step: 0.1,
    why: 'O app não cronometra o começo nem o fim da volta: 0,7 s aqui são cerca de 1,1 s da volta inteira. Os protocolos de estudo usam cerca de 2 s. O número é escolha deste app, para só apontar quem solta a carga.',
  },
  totalMax: {
    label: 'Repetição: tempo máximo', unit: 's', default: 8, min: 3, max: 15, step: 0.5,
    why: 'Resultados de hipertrofia são parecidos entre 0,5 e 8 s por repetição (Schoenfeld, 2015).',
  },
};
export const returnCheck = {
  id: 'ritmo', label: 'Volta', unit: 's',
  evaluate(rep, L, M) {
    const slow = atMost(rep.total, L.totalMax, M.sec);
    if (slow.status === 'corrigir') return { ...slow, cue: 'Repetição muito lenta.' };
    return { ...atLeast(rep.ascent, L.voltaMin, M.sec), cue: 'Volte mais devagar.' };
  },
};

/** Junta o ângulo do começo com o aviso de que a repetição anterior não voltou até o início. */
export const fullReturn = (rep, result, cue) => (
  result.status !== 'na' && rep.topIncomplete ? { ...result, status: 'corrigir', cue } : { ...result, cue });

export { atMost, atLeast };

export const armSetup = [
  'Celular na vertical, a uns 3 m de você. A altura não precisa ser exata; importa não o inclinar mais que uns 15°. Se precisar inclinar, deixe-o mais baixo.',
  'Câmera exatamente de lado. O cotovelo e a mão do lado da câmera precisam aparecer o tempo todo, sem barra, cabo ou máquina na frente.',
];
