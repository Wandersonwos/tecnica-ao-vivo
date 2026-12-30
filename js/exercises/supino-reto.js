// Supino reto com barra, filmado de lado. Limites: docs/REFERENCIAS.md
import { benchPress, benchSetup, flatPose } from '../core/supino.js';

export default {
  ...benchPress,
  id: 'supino-reto',
  name: 'Supino reto com barra',
  machine: 'Barbell Bench Press',
  short: 'Supino reto',
  notSeen: 'Deitado, o punho aparece mal, e o app não avalia se os braços esticam até o fim. De lado a câmera não vê a abertura dos cotovelos, se um braço sobe mais que o outro, se a barra toca o peito nem se os ombros saem do lugar.',
  startPose: flatPose,
  setup: [...benchSetup, 'Deite-se e segure a barra com os braços esticados. O app começa quando você ficar parado assim.'],
};
