// Puxada alta sentado, com duas manoplas, filmada de lado. Limites: docs/REFERENCIAS.md
import { pulldown } from '../core/puxada-alta.js';
import { armSetup } from '../core/bracos.js';

export default {
  ...pulldown,
  id: 'puxada-alta-sentado',
  name: 'Puxada alta sentado',
  machine: 'Seated Dual-Handle Lat Pulldown',
  short: 'Puxada sentado',
  notSeen: 'De lado a câmera não vê se um braço puxa mais que o outro, se os ombros sobem nem o arco da lombar.',
  startPose: (m) => m.lift > 65 && Math.abs(m.trunk) < 35 && m.thigh < 45,
  setup: [...armSetup, 'Sente-se e segure as manoplas com os braços esticados para cima. As mãos precisam caber na imagem. O app começa quando você ficar parado assim.'],
};
