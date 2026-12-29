// Critérios comuns aos exercícios de empurrar. O sinal é a distância da mão ao ombro, em % da coxa: com os cotovelos
// abertos para os lados, os ângulos do braço enganam quando vistos de lado, mas a posição da mão não.
import { atMost, armMargin, armPoints } from './bracos.js';

export const pushPoints = armPoints;

export const lockoutLimit = (value, why) => ({
  extensao: { label: 'Fim: flexão máxima do cotovelo', unit: '°', default: value, min: 5, max: 60, step: 1, why },
});
export const lockoutCheck = (cue) => ({
  id: 'extensao', label: 'Extensão', unit: '°', cue,
  evaluate: (rep, L, M) => atMost(rep.atBottom('elbowFlexion'), L.extensao, armMargin(M)),
});
