// Decide se um quadro serve para medir. Na dúvida, o quadro é recusado:
// é melhor dizer "não vi" do que aprovar uma execução que não foi vista.
import { sidePoints, lengths, dist, facing, POINTS, POINT_NAMES } from './geometry.js';

/** Pontos e segmentos que precisam estar certos. Um exercício pode trazer os seus em `points` e `rigid`. */
export const REQUIRED = ['shoulder', 'hip', 'knee', 'ankle'];
const RIGID = ['trunk', 'thigh', 'shank'];

export const REASONS = {
  semPessoa: { screen: 'Não vejo ninguém', voice: 'Não estou vendo você.' },
  foraQuadro: { screen: 'Corpo fora do quadro', voice: 'Seu corpo saiu do quadro. Afaste o celular.' },
  longe: { screen: 'Você está longe demais', voice: 'Você está longe demais da câmera.' },
  pontosOcultos: { screen: 'Parte do corpo tapada', voice: 'Não vejo bem o seu corpo.' },
  naoLateral: { screen: 'Fique de lado para a câmera', voice: 'Fique de lado para a câmera.' },
  incoerente: { screen: 'Medida não confiável: algo tapa o corpo', voice: 'Algo está tapando o seu corpo.' },
  fiqueEmPe: { screen: 'Fique em pé e parado um instante', voice: 'Fique em pé, parado, para começar.' },
  fiqueNaPassada: { screen: 'Fique em cima, na passada, e parado um instante', voice: 'Fique em cima, na passada, parado, para começar.' },
  posicaoInicial: { screen: 'Fique na posição inicial, parado um instante', voice: 'Fique na posição inicial, parado, para começar.' },
  posicaoFrente: { screen: 'Fique de frente, braços ao lado do corpo', voice: 'Fique de frente para o celular, com os braços ao lado do corpo.' },
  posicaoOmbros: { screen: 'Fique de frente, mãos na altura dos ombros', voice: 'Fique de frente para o celular, com as mãos na altura dos ombros.' },
  posicaoDeLado: { screen: 'Deite-se de lado, de frente para o celular, e fique parado', voice: 'Deite-se de lado, de frente para o celular, e fique parado para começar.' },
  posicaoPranchaLateral: { screen: 'Fique na prancha lateral, de frente para o celular', voice: 'Fique na prancha lateral, de frente para o celular, para começar.' },
  naoFrontal: { screen: 'Fique de frente para a câmera', voice: 'Fique de frente para o celular.' },
  foraDoPlano: { screen: 'Abra os braços para os lados, não para a frente', voice: 'Abra os braços para os lados, não para a frente.' },
  posicaoPrancha: { screen: 'Fique na prancha, corpo reto e parado', voice: 'Fique na prancha, com o corpo reto, para começar.' },
  posicaoCachorro: { screen: 'Mãos e pés no chão, quadril no alto', voice: 'Mãos e pés no chão, com o quadril no alto, para começar.' },
  passada: { screen: 'Ponha um pé bem à frente do outro', voice: 'Ponha um pé bem à frente do outro.' },
  lento: { screen: 'Celular lento: poucas imagens por segundo', voice: 'O celular está lento. Use o modelo leve.' },
};

const MIN_STRIDE = 0.5; // distância entre os tornozelos, em canelas, para dizer qual perna está à frente

/** Lado a medir: o mais visível ou, nos exercícios com passada (`split`), o da perna da frente. */
export function pickSide(landmarks, { split = false, aspect = 1, points = REQUIRED } = {}) {
  const score = (s) => points.reduce((sum, n) => sum + (landmarks[POINTS[s][n]].visibility ?? 0), 0);
  const seen = score('left') >= score('right') ? 'left' : 'right';
  if (!split) return seen;
  const l = sidePoints(landmarks, 'left', aspect), r = sidePoints(landmarks, 'right', aspect);
  return (l.ankle.x - r.ankle.x) * facing(seen === 'left' ? l : r) >= 0 ? 'left' : 'right';
}

/** Devolve { ok, reason, hidden[], points, len }. `base` é a calibração em pé (ou null). */
export function assess(landmarks, { side, aspect, base, minVisibility, lengthTolerance, split = false, required = REQUIRED, rigid = RIGID, stretch = {}, visibility = {} }) {
  if (!landmarks) return { ok: false, reason: 'semPessoa', hidden: [] };
  const points = sidePoints(landmarks, side, aspect);
  const len = lengths(points);
  const result = (reason, hidden = []) => ({ ok: !reason, reason, hidden, points, len });

  const outside = required.filter((n) => {
    const p = landmarks[POINTS[side][n]];
    return p.x < 0.005 || p.x > 0.995 || p.y < 0.005 || p.y > 0.995;
  });
  if (outside.length) return result('foraQuadro', outside.map((n) => POINT_NAMES[n]));

  const hidden = required.filter((n) => points[n].v < Math.min(minVisibility, visibility[n] ?? 1));
  if (hidden.length) return result('pontosOcultos', hidden.map((n) => POINT_NAMES[n]));

  if (len.trunk + len.thigh + len.shank < 0.3) return result('longe');

  // De lado, os dois ombros e os dois quadris quase coincidem na imagem.
  const l = sidePoints(landmarks, 'left', aspect), r = sidePoints(landmarks, 'right', aspect);
  const ref = base ? base.len.trunk : len.trunk;
  if (Math.max(dist(l.shoulder, r.shoulder), dist(l.hip, r.hip)) / ref > 0.45) return result('naoLateral');

  // Com passada, a perna medida tem de continuar à frente. Trocar de perna obriga a calibrar de novo.
  if (split) {
    const back = side === 'left' ? r : l;
    const seen = back.ankle.v >= minVisibility;
    if (!base && !seen) return result('pontosOcultos', ['tornozelo de trás']);
    const stride = (points.ankle.x - back.ankle.x) * (base?.dir ?? facing(points)) / (base ?? { len }).len.shank;
    if (seen && stride < MIN_STRIDE) return result('passada');
  }

  // O modelo inventa pontos tapados e pode dar-lhes visibilidade alta. Mas ossos não
  // mudam de tamanho: se um segmento encolhe ou estica muito, o ponto está errado.
  if (base) {
    // A coxa ganha folga: no fundo o ponto do quadril desliza e ela encolhe até ~70% mesmo
    // com o corpo bem visto. Abaixo de ~65%, nos vídeos de teste, o quadril estava no lugar errado.
    // `stretch`: folga a mais só para crescer, quando a posição inicial faz o segmento parecer curto.
    const bad = rigid.some((k) => {
      const change = len[k] / base.len[k] - 1;
      return Math.abs(change) > lengthTolerance + (k === 'thigh' ? 0.08 : 0) + (change > 0 ? stretch[k] ?? 0 : 0);
    });
    if (bad) return result('incoerente');
  }
  return result(null);
}
