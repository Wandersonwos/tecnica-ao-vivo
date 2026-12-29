// MediaPipe Pose Landmarker, servido deste mesmo site (nada vem de CDN).
import { FilesetResolver, PoseLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';

const url = (p) => new URL(`../${p}`, import.meta.url).href;
let current = null; // { key, landmarker, delegate }

export async function loadPose(model, delegate) {
  const key = `${model}/${delegate}`;
  if (current?.key === key) return current;
  current?.landmarker.close();
  current = null;
  const files = await FilesetResolver.forVisionTasks(url('vendor/mediapipe/wasm'));
  const create = (d) => PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: url(`models/pose_landmarker_${model}.task`), delegate: d },
    runningMode: 'VIDEO', numPoses: 1,
    minPoseDetectionConfidence: 0.6, minPosePresenceConfidence: 0.6, minTrackingConfidence: 0.6,
  });
  let used = delegate, landmarker;
  try { landmarker = await create(delegate); } catch (e) {
    if (delegate === 'CPU') throw e;
    console.warn('GPU indisponível, usando CPU', e);
    used = 'CPU';
    landmarker = await create('CPU');
  }
  current = { key, landmarker, delegate: used, last: 0 };
  return current;
}

/** 33 pontos normalizados ou null. */
export function detect(pose, video) {
  pose.last = Math.max(pose.last + 1, performance.now()); // o MediaPipe exige tempo sempre crescente
  return pose.landmarker.detectForVideo(video, pose.last).landmarks[0] ?? null;
}
