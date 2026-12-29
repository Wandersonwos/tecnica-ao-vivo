// Fonte de imagem: câmera ou arquivo de vídeo do aparelho.
let stream = null, objectUrl = null, lock = null;

export class CameraError extends Error {}
const MESSAGES = {
  NotAllowedError: 'Sem permissão para a câmera. Toque no cadeado ao lado do endereço e permita.',
  NotFoundError: 'Nenhuma câmera encontrada.',
  NotReadableError: 'Outro app está usando a câmera. Feche-o e tente de novo.',
};

/**
 * Abre a lente guardada ou a padrão daquele lado, sempre no zoom mais aberto que ela permite.
 * Devolve { front, zoom, index, lenses }: lenses são as lentes do mesmo lado que o navegador deixa usar.
 */
export async function openCamera(video, facingMode, deviceId) {
  if (!navigator.mediaDevices) throw new CameraError('A câmera só funciona em endereço https.');
  // 4:3 costuma usar o sensor inteiro, com campo de visão maior.
  const open = (which) => navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { ...which, width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
  });
  try {
    try { stream = await open(deviceId ? { deviceId: { exact: deviceId } } : { facingMode }); } catch (e) {
      if (!deviceId || e.name === 'NotAllowedError') throw e;
      stream = await open({ facingMode }); // a lente guardada não existe mais ou não abre
    }
  } catch (e) { throw new CameraError(MESSAGES[e.name] ?? `Não consegui abrir a câmera (${e.name}).`); }
  const [track] = stream.getVideoTracks();
  const zoom = await widest(track);
  video.srcObject = stream;
  await video.play();
  const { deviceId: id, facingMode: facing } = track.getSettings();
  const lenses = await lensesLike(track.label, id);
  return { front: (facing ?? facingMode) === 'user', zoom, lenses, index: Math.max(0, lenses.indexOf(id)) };
}

/** Em alguns celulares a grande-angular é a mesma câmera com zoom menor que 1. */
async function widest(track) {
  const range = track.getCapabilities?.().zoom;
  if (!range) return null;
  try { await track.applyConstraints({ advanced: [{ zoom: range.min }] }); } catch { /* fica como está */ }
  return track.getSettings().zoom ?? null;
}

/** O Chrome do Android chama as câmeras de "camera 1, facing front". Sem essa pista, lista todas. */
async function lensesLike(label, id) {
  const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.deviceId);
  const side = /front|back/i.exec(label)?.[0].toLowerCase();
  const same = side ? all.filter((d) => d.label.toLowerCase().includes(side)) : all;
  const ids = same.map((d) => d.deviceId);
  return ids.includes(id) ? ids : [id, ...ids];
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
