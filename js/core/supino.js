// Critérios comuns aos supinos com barra, filmados de lado. A repetição é contada pela altura do cotovelo em relação
// ao ombro. Deitado, o punho aparece mal: no teste o modelo leu 39 a 51° de cotovelo com o braço quase reto (8°),
// por isso a extensão em cima não é avaliada. Só se confere se o cotovelo voltou ao alto.
import { atMost, tempoLimits, tempoCheck } from './checks.js';
import { swingLimit, swingCheck, fullReturn } from './bracos.js';

export const benchPress = {
  points: ['shoulder', 'elbow', 'hip', 'knee'],
  rigid: ['trunk', 'thigh'],
  startReason: 'posicaoInicial',
  overhead: 'descanso',

  signal: (m) => -m.elbowLift,
  // Com o braço erguido o modelo sobe o ombro: 76% reais aparecem como 40 a 50%. Por isso os limiares são baixos.
  reps: { start: 9, end: 7, minRange: 14 },

  limits: {
    fundo: {
      label: 'Embaixo: cotovelo acima do ombro, no máximo', unit: '%', default: 10, min: -20, max: 60, step: 5,
      why: 'Em % do comprimento da coxa. As fontes pedem a barra no peito ou logo acima dele; a câmera vê melhor o cotovelo, que nessa altura fica perto da linha do ombro. O número é escolha deste app.',
    },
    ...swingLimit(12, 'Quadril e costas ficam no banco. Não achei tolerância publicada: o número é escolha deste app.'),
    ...tempoLimits,
    descidaMin: { ...tempoLimits.descidaMin, default: 0.5, why: 'O app não cronometra o começo nem o fim: 0,5 s aqui é cerca de 1 s da descida inteira. Descer com controle (NASM); num estudo, 2 s (2020). O número é escolha deste app, para só apontar quem deixa a barra cair.' },
  },

  progress: (m, L) => (45 - m.elbowLift) / (45 - L.fundo),
  checks: [
    swingCheck('Mantenha o quadril no banco.'),
    {
      id: 'amplitude', label: 'Amplitude', unit: '%',
      evaluate(rep, L) {
        const low = atMost(rep.atBottom('elbowLift'), L.fundo, 8);
        return low.status === 'corrigir' ? { ...low, cue: 'Desça mais a barra, até perto do peito.' } : fullReturn(rep, low, 'Suba a barra até o fim.');
      },
    },
    tempoCheck,
  ],
};
export const flatPose = (m) => m.trunk < -68 && m.trunk > -115 && m.kneeFlexion > 30 && m.elbowLift > 27;

export const benchSetup = [
  'Celular na vertical, na altura do banco ou pouco acima, exatamente de lado e longe o bastante para caber da cabeça aos joelhos.',
  'Do lado da câmera, nada pode tapar ombro, cotovelo e quadril. O braço da máquina e os cabos ficam do outro lado, se possível.',
];
