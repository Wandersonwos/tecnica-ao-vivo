// Fonte de imagem: câmera ou arquivo de vídeo do aparelho.
let stream = null, objectUrl = null, lock = null;

export class CameraError extends Error {}
const MESSAGES = {
  NotAllowedError: 'Sem permissão para a câmera. Toque no cadeado ao lado do endereço e permita.',
  NotFoundError: 'Nenhuma câmera encontrada.',
  NotReadableError: 'Outro app está usando a câmera. Feche-o e tente de novo.',
};

export async function openCamera(video, facingMode) {
  if (!navigator.mediaDevices) throw new CameraError('A câmera só funciona em endereço https.');
  try {
    // 4:3 costuma usar o sensor inteiro, com campo de visão maior.
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode, width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    });
  } catch (e) { throw new CameraError(MESSAGES[e.name] ?? `Não consegui abrir a câmera (${e.name}).`); }
  video.srcObject = stream;
  await video.play();
}

export async function openFile(video, file) {
  objectUrl = URL.createObjectURL(file);
  video.src = objectUrl;
  try { await video.play(); } catch { throw new CameraError('O navegador não consegue abrir este vídeo.'); }
}

export function closeSource(video) {
  stream?.getTracks().forEach((t) => t.stop());
  video.pause();
  video.srcObject = null;
  video.removeAttribute('src');
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  stream = objectUrl = null;
}

export async function keepAwake(on) {
  try {
    if (on) lock = await navigator.wakeLock?.request('screen');
    else { await lock?.release(); lock = null; }
  } catch { /* bateria fraca ou sem suporte */ }
}

/** Desnível do celular pelo sensor de gravidade. Só avisa; não corrige os ângulos. */
export const tilt = { roll: null, pitch: null };
addEventListener('devicemotion', ({ accelerationIncludingGravity: g }) => {
  if (!g || g.x === null) return;
  const total = Math.hypot(g.x, g.y, g.z);
  if (total < 5) return;
  const a = Math.abs(Math.atan2(g.x, g.y) * 180 / Math.PI) % 90;
  tilt.roll = Math.min(a, 90 - a);
  tilt.pitch = Math.asin(Math.min(1, Math.abs(g.z) / total)) * 180 / Math.PI;
});
