// Diz como arrumar a câmera ou a posição para o corpo caber na imagem.
// O modelo estima pontos fora do quadro (coordenadas < 0 ou > 1), e isso mostra para que lado falta espaço.
import { POINTS, sidePoints, lengths } from './geometry.js';

const EDGE = 0.02;
const HINTS = {
  ninguem: { screen: 'Não vejo você', voice: 'Não estou vendo você.' },
  afaste: { screen: 'Afaste-se', voice: 'Você não cabe na imagem. Afaste-se do celular.' },
  baixo: { screen: 'Pés cortados', voice: 'Seus pés estão cortados. Afaste-se, ou aponte o celular mais para baixo.' },
  quadril: { screen: 'Quadril cortado', voice: 'Seu quadril está cortado. Afaste-se, ou aponte o celular mais para baixo.' },
  cima: { screen: 'Ombros cortados', voice: 'Seus ombros estão cortados. Afaste-se, ou aponte o celular mais para cima.' },
  lado: { screen: 'Vá para o meio', voice: 'Vá para o meio da imagem.' },
  perto: { screen: 'Chegue mais perto', voice: 'Chegue mais perto do celular.' },
};

/** null se o corpo cabe; senão { id, screen, voice }. `front`: exercício de frente, que não precisa das pernas nem das mãos. */
export function framingHint(landmarks, aspect, front = false) {
  const hint = (id) => ({ id, ...HINTS[id] });
  if (!landmarks) return hint('ninguem');
  const at = (...names) => names.flatMap((n) => [landmarks[POINTS.left[n]], landmarks[POINTS.right[n]]]);
  const top = Math.min(...at('shoulder').map((p) => p.y));
  const bottom = Math.max(...at(...(front ? ['hip'] : ['ankle', 'heel', 'toe'])).map((p) => p.y));
  const xs = at(...(front ? ['shoulder', 'elbow', 'hip'] : ['shoulder', 'hip', 'knee', 'ankle'])).map((p) => p.x);
  const cutTop = top < EDGE, cutBottom = bottom > 1 - EDGE;
  const cutLeft = Math.min(...xs) < EDGE, cutRight = Math.max(...xs) > 1 - EDGE;
  if ((cutTop && cutBottom) || (cutLeft && cutRight)) return hint('afaste');
  if (cutBottom) return hint(front ? 'quadril' : 'baixo');
  if (cutTop) return hint('cima');
  if (cutLeft || cutRight) return hint('lado');
  // Soma dos segmentos, e não a altura na imagem, que cai quando a pessoa agacha.
  const len = lengths(sidePoints(landmarks, 'left', aspect));
  if (front) return len.trunk < 0.15 ? hint('perto') : null;
  if (len.trunk + len.thigh + len.shank < 0.35) return hint('perto');
  return null;
}
