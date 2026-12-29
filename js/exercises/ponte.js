// Elevação de quadril deitado no chão, com carga ou no Pilates, filmada de lado. Limites: docs/REFERENCIAS.md
import { bridge, bridgeSetup } from '../core/ponte.js';

export default {
  id: 'ponte',
  name: 'Elevação de quadril no chão (ponte)',
  machine: 'Supine Hip Thrust · Mat Shoulder Bridg',
  spoken: 'Ponte',
  short: 'Ponte',
  notSeen: 'A câmera não vê a coluna subir vértebra por vértebra, o arco da lombar nem se os joelhos se afastam.',
  startPose: (m) => m.trunk < -65 && m.trunk > -120 && m.kneeFlexion > 45 && m.hipBend > 20 && m.hipBend < 80,
  ...bridge({
    alinhado: { default: 15, why: 'Ombro, quadril e joelho em linha no alto (Kim, 2023; Merrithew, 2014). A folga é escolha deste app.' },
    totalMax: 15, // no Pilates há pausa em cima e descida lenta
  }),
  setup: [...bridgeSetup, 'Deite-se de barriga para cima, joelhos dobrados e pés no chão. O app começa quando você ficar parado assim.'],
};
