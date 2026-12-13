import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

/** All URLs are same-origin build artifacts. Never send frames off device. */
export async function loadHandDetector() {
  const path = new URL('./language-vision/', document.baseURI).href;
  const runtime = await FilesetResolver.forVisionTasks(path);
  return HandLandmarker.createFromOptions(runtime, {
    baseOptions: { modelAssetPath: new URL('hand_landmarker.task', path).href, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: 0.65,
    minHandPresenceConfidence: 0.65,
  });
}
