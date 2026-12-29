// Elevação pélvica com as costas apoiadas no banco e cinto, filmada de lado. Limites: docs/REFERENCIAS.md
import { bridge, bridgeSetup } from '../core/ponte.js';
import { atMost } from '../core/checks.js';

export default {
  id: 'elevacao-pelvica-banco',
  name: 'Elevação pélvica no banco',
  machine: 'Belt Hip Thrust',
  short: 'Elevação pélvica',
  notSeen: 'A câmera não separa o arco da lombar da extensão do quadril, nem vê se os joelhos caem para dentro.',
  startPose: (m) => m.trunk < -20 && m.trunk > -100 && m.kneeFlexion > 50 && m.hipBend > 25 && m.hipBend < 95,
  ...bridge({
    alinhado: { default: 20, why: 'O ideal é tronco e coxa em linha (NSCA, 2011), mas praticantes treinados parecem parar um pouco antes: cerca de 18° (2020, só o trecho da busca). Escolha deste app.' },
    extraLimits: {
      canela: {
        label: 'No alto: canela longe da vertical, no máximo', unit: '°', default: 25, min: 5, max: 45, step: 1,
        why: 'A orientação é canela vertical e joelho a 90° no alto (NSCA, 2011). A folga é escolha deste app.',
      },
    },
    extraChecks: [{
      id: 'canela', label: 'Canela no alto', unit: '°',
      evaluate(rep, L, M) {
        const tilt = rep.atBottom('tibia');
        return { ...atMost(tilt === null ? null : Math.abs(tilt), L.canela, M.deg), cue: tilt > 0 ? 'Pés um pouco mais à frente.' : 'Pés mais perto do quadril.' };
      },
    }],
  }),
  setup: [...bridgeSetup, 'Apoie as costas no banco, prenda o cinto e deixe o quadril embaixo. O app começa quando você ficar parado assim.'],
};
