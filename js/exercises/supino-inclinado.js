// Supino inclinado com barra, filmado de lado. Limites: docs/REFERENCIAS.md
import { benchPress, benchSetup } from '../core/supino.js';

export default {
  ...benchPress,
  id: 'supino-inclinado',
  name: 'Supino inclinado com barra',
  machine: 'Incline Barbell Bench Press',
  short: 'Supino inclinado',
  notSeen: 'Deitado, o punho aparece mal, e o app não avalia se os braços esticam até o fim. De lado a câmera não vê a abertura dos cotovelos, se um braço sobe mais que o outro, se a barra toca o peito nem se os ombros saem do lugar.',
  startPose: (m) => m.trunk <= -20 && m.trunk > -72 && m.elbowLift > 27,
  setup: [...benchSetup, 'Encosto entre 30 e 45° do chão. Deite-se e segure a barra com os braços esticados. O app começa quando você ficar parado assim.'],
};
