// Puxada alta ajoelhado, com barra, filmada de lado. Limites: docs/REFERENCIAS.md
import { pulldown } from '../core/puxada-alta.js';
import { armSetup } from '../core/bracos.js';
import { facingKneeling } from '../core/geometry.js';

export default {
  ...pulldown,
  id: 'puxada-alta-ajoelhado',
  name: 'Puxada alta ajoelhado',
  machine: 'Kneeling Barbell Lat Pulldown',
  short: 'Puxada ajoelhado',
  notSeen: 'De lado a câmera não vê se um braço puxa mais que o outro, se os ombros sobem nem o arco da lombar.',
  facing: facingKneeling,
  startPose: (m) => m.lift > 65 && Math.abs(m.trunk) < 35 && m.thigh > 45,
  setup: [...armSetup, 'Ajoelhe-se e segure a barra com os braços esticados para cima. As mãos precisam caber na imagem. O app começa quando você ficar parado assim.'],
};
