// Critérios comuns aos agachamentos filmados de lado. Cada exercício escolhe os seus e define os limites.
import { atMost } from './checks.js';

/** Limites com o mesmo significado em todos; o módulo dá o valor padrão e o porquê. */
export const squatLimits = ({ coxa, tronco, quadrilSobe, canela, calcanhar }) => ({
  coxa: { label: 'Amplitude: coxa acima da paralela, no máximo', unit: '°', min: -20, max: 40, step: 1, ...coxa },
  tronco: { label: 'Tronco: inclinação máxima', unit: '°', min: 10, max: 75, step: 1, ...tronco },
  quadrilSobe: {
    label: 'Subida: tronco pode cair mais, no máximo', unit: '°', default: 10, min: 3, max: 25, step: 1,
    why: 'Quadril e tronco devem subir juntos (ACE; Myer, 2014). O número é escolha deste app.', ...quadrilSobe,
  },
  canela: { label: 'Joelho: avanço máximo (inclinação da canela)', unit: '°', min: 10, max: 60, step: 1, ...canela },
  calcanhar: {
    label: 'Calcanhar: elevação máxima', unit: '°', default: 12, min: 5, max: 30, step: 1,
    why: 'O pé deve ficar inteiro no chão. Só vale se o tornozelo também subir; senão, o app não avalia.', ...calcanhar,
  },
});

/** 0 na posição inicial, 1 quando atinge a amplitude pedida. */
export const squatProgress = (m, L) => (90 - m.thigh) / (90 - L.coxa);

export const depthCheck = (cue = 'Desça mais.') => ({
  id: 'amplitude', label: 'Amplitude', unit: '°', cue,
  evaluate: (rep, L, M) => atMost(rep.atBottom('thigh'), L.coxa, M.deg),
});

export const trunkCheck = ({ lean = 'Peito mais alto.', drop = 'Suba o peito junto com o quadril.' } = {}) => ({
  id: 'tronco', label: 'Tronco', unit: '°',
  evaluate(rep, L, M) {
    const tilt = atMost(rep.max('trunk'), L.tronco, M.deg);
    const bottom = rep.atBottom('trunk');
    const peak = rep.max('trunk', rep.bottomEnd, rep.bottomEnd + rep.ascent * 0.6);
    const fall = atMost(bottom === null || peak === null ? null : peak - bottom, L.quadrilSobe, M.deg);
    if (fall.status === 'corrigir') return { ...fall, cue: drop };
    if (tilt.status === 'ok' && fall.status !== 'ok') return fall;
    return { ...tilt, cue: lean };
  },
});

export const shinCheck = (cue = 'Leve o quadril mais para trás.', label = 'Joelhos') => ({
  id: 'joelhos', label, unit: '°', cue,
  evaluate: (rep, L, M) => atMost(rep.max('tibia'), L.canela, M.deg),
});

export const heelCheck = (cue = 'Mantenha o calcanhar no chão.') => ({
  id: 'calcanhar', label: 'Calcanhar', unit: '°', cue, optional: true,
  evaluate: (rep, L, M) => atMost(rep.heelRise(L.calcanhar), L.calcanhar, M.deg),
});

export const sideSetup = [
  'Celular na vertical, a uns 3 m de você. A altura não precisa ser exata; importa não o inclinar mais que uns 15°. Se precisar inclinar, deixe-o mais baixo.',
  'Câmera exatamente de lado, do lado em que os cabos e o braço da máquina menos tapam você.',
];
