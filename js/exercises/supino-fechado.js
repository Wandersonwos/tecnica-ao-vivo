// Supino com pegada fechada, filmado de lado. Limites: docs/REFERENCIAS.md
import { benchPress, benchSetup, flatPose } from '../core/supino.js';

export default {
  ...benchPress,
  id: 'supino-fechado',
  name: 'Supino com pegada fechada',
  machine: 'Barbell Narrow Grip Bench Press',
  short: 'Supino fechado',
  notSeen: 'Deitado, o punho aparece mal, e o app não avalia se os braços esticam até o fim. De lado a câmera não vê a abertura dos cotovelos, se um braço sobe mais que o outro, se a barra toca o peito nem se os ombros saem do lugar. Também não mede a distância entre as mãos.',
  startPose: flatPose,
  setup: [...benchSetup, 'Mãos na largura dos ombros, mais ou menos. Deite-se e segure a barra com os braços esticados. O app começa quando você ficar parado assim.'],
};
