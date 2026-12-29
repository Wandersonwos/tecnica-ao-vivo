// Decide se um quadro serve para medir. Na dúvida, o quadro é recusado:
// é melhor dizer "não vi" do que aprovar uma execução que não foi vista.
import { sidePoints, lengths, dist, POINTS, POINT_NAMES } from './geometry.js';

export const REQUIRED = ['shoulder', 'hip', 'knee', 'ankle'];

export const REASONS = {
  semPessoa: { screen: 'Não vejo ninguém', voice: 'Não estou vendo você.' },
  foraQuadro: { screen: 'Corpo fora do quadro', voice: 'Seu corpo saiu do quadro. Afaste o celular.' },
  longe: { screen: 'Você está longe demais', voice: 'Você está longe demais da câmera.' },
  pontosOcultos: { screen: 'Parte do corpo tapada', voice: 'Não vejo bem o seu corpo.' },
  naoLateral: { screen: 'Fique de lado para a câmera', voice: 'Fique de lado para a câmera.' },
  incoerente: { screen: 'Medida não confiável: algo tapa o corpo', voice: 'Algo está tapando o seu corpo.' },
  fiqueEmPe: { screen: 'Fique em pé e parado um instante', voice: 'Fique em pé, parado, para começar.' },
  lento: { screen: 'Celular lento: poucas imagens por segundo', voice: 'O celular está lento. Use o modelo leve.' },
};

export function pickSide(landmarks) {
  const score = (s) => REQUIRED.reduce((sum, n) => sum + (landmarks[POINTS[s][n]].visibility ?? 0), 0);
  return score('left') >= score('right') ? 'left' : 'right';
}

/** Devolve { ok, reason, hidden[], points, len }. `base` é a calibração em pé (ou null). */
export function assess(landmarks, { side, aspect, base, minVisibility, lengthTolerance }) {
  if (!landmarks) return { ok: false, reason: 'semPessoa', hidden: [] };
  const points = sidePoints(landmarks, side, aspect);
  const len = lengths(points);
  const result = (reason, hidden = []) => ({ ok: !reason, reason, hidden, points, len });

  const outside = REQUIRED.filter((n) => {
    const p = landmarks[POINTS[side][n]];
    return p.x < 0.005 || p.x > 0.995 || p.y < 0.005 || p.y > 0.995;
  });
  if (outside.length) return result('foraQuadro', outside.map((n) => POINT_NAMES[n]));

  const hidden = REQUIRED.filter((n) => points[n].v < minVisibility);
  if (hidden.length) return result('pontosOcultos', hidden.map((n) => POINT_NAMES[n]));

  if (len.trunk + len.thigh + len.shank < 0.3) return result('longe');

  // De lado, os dois ombros e os dois quadris quase coincidem na imagem.
  const l = sidePoints(landmarks, 'left', aspect), r = sidePoints(landmarks, 'right', aspect);
  const ref = base ? base.len.trunk : len.trunk;
  if (Math.max(dist(l.shoulder, r.shoulder), dist(l.hip, r.hip)) / ref > 0.45) return result('naoLateral');

  // O modelo inventa pontos tapados e pode dar-lhes visibilidade alta. Mas ossos não
  // mudam de tamanho: se um segmento encolhe ou estica muito, o ponto está errado.
  if (base) {
    // A coxa ganha folga: no fundo o ponto do quadril desliza e ela encolhe até ~70% mesmo
    // com o corpo bem visto. Abaixo de ~65%, nos vídeos de teste, o quadril estava no lugar errado.
    const bad = Object.keys(len).some((k) =>
      Math.abs(len[k] / base.len[k] - 1) > lengthTolerance + (k === 'thigh' ? 0.08 : 0));
    if (bad) return result('incoerente');
  }
  return result(null);
}
