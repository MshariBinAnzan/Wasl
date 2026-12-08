import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import {
  classifyArslLandmarks,
  Point3D,
  RecognitionEngine,
  SignPrediction,
} from './arslClassifier';
import { matchAgainstReferenceTemplates } from './templateMatcher';

export type { Point3D, RecognitionEngine, SignPrediction };
export type EngineStatus = 'idle' | 'loading' | 'ready' | 'fallback';

export interface RecognitionResult {
  predictions: SignPrediction[];
  landmarks: Point3D[] | null;
  engine: RecognitionEngine;
  usedFallbackNotice: boolean;
}

const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let landmarkerInstance: HandLandmarker | null = null;
let landmarkerPromise: Promise<HandLandmarker | null> | null = null;
let engineStatus: EngineStatus = 'idle';

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17],            // Palm arch
];

export function getEngineStatus(): EngineStatus {
  return engineStatus;
}

export async function initHandLandmarker(): Promise<HandLandmarker | null> {
  if (landmarkerInstance) return landmarkerInstance;
  if (landmarkerPromise) return landmarkerPromise;

  engineStatus = 'loading';
  landmarkerPromise = (async () => {
    try {
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      const landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: HAND_MODEL_URL,
          delegate: 'CPU',
        },
        runningMode: 'IMAGE',
        numHands: 1,
        minHandDetectionConfidence: 0.35,
        minHandPresenceConfidence: 0.35,
        minTrackingConfidence: 0.35,
      });
      landmarkerInstance = landmarker;
      engineStatus = 'ready';
      return landmarker;
    } catch {
      engineStatus = 'fallback';
      return null;
    }
  })();

  return landmarkerPromise;
}

/**
 * Recognizes an Arabic Sign Language letter 100% locally in the browser with no API key required.
 * Combines exact chart-illustration template matching with MediaPipe 21-point 3D hand landmark classification,
 * and gracefully falls back to visual matching offline.
 */
export async function recognizeSignImage(image: HTMLImageElement): Promise<RecognitionResult> {
  const [templateResult, landmarker] = await Promise.all([
    matchAgainstReferenceTemplates(image, 'reference-match', 5),
    initHandLandmarker(),
  ]);

  let detectedLandmarks: Point3D[] | null = null;
  if (landmarker) {
    try {
      const mpResult = landmarker.detect(image);
      if (mpResult.landmarks && mpResult.landmarks.length > 0) {
        detectedLandmarks = mpResult.landmarks[0].map((pt) => ({
          x: pt.x,
          y: pt.y,
          z: pt.z ?? 0,
        }));
      }
    } catch {
      detectedLandmarks = null;
    }
  }

  // 1) Near-exact reference illustration match (works 100% offline with zero network)
  if (templateResult.topScore >= 0.86 && templateResult.predictions.length > 0) {
    return {
      predictions: templateResult.predictions,
      landmarks: detectedLandmarks,
      engine: 'reference-match',
      usedFallbackNotice: false,
    };
  }

  // 2) Real-world hand photo analyzed via MediaPipe 21-landmark 3D anatomy
  if (detectedLandmarks) {
    const predictions = classifyArslLandmarks(detectedLandmarks, 5);
    return {
      predictions,
      landmarks: detectedLandmarks,
      engine: 'mediapipe-3d',
      usedFallbackNotice: false,
    };
  }

  // 3) Graceful visual fallback if no hand landmarks were detected or offline
  const fallback = await matchAgainstReferenceTemplates(image, 'visual-fallback', 5);
  return {
    predictions: fallback.predictions,
    landmarks: null,
    engine: 'visual-fallback',
    usedFallbackNotice: true,
  };
}

/**
 * Draws the uploaded image onto a canvas with the 21-point MediaPipe hand skeleton overlay.
 */
export function drawHandLandmarks(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  landmarks: Point3D[] | null
): void {
  const maxW = 480;
  const maxH = 340;
  const natW = image.naturalWidth || image.width || 300;
  const natH = image.naturalHeight || image.height || 300;
  const scale = Math.min(maxW / natW, maxH / natH, 1.5);

  const w = Math.max(120, Math.round(natW * scale));
  const h = Math.max(120, Math.round(natH * scale));
  canvas.width = w;
  canvas.height = h;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(image, 0, 0, w, h);

  if (!landmarks || landmarks.length < 21) return;

  ctx.lineWidth = Math.max(2, w * 0.008);
  ctx.strokeStyle = '#38B2AC';
  ctx.lineCap = 'round';
  for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
    const a = landmarks[startIdx];
    const b = landmarks[endIdx];
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
  }

  const radius = Math.max(3, w * 0.012);
  for (let i = 0; i < landmarks.length; i++) {
    const pt = landmarks[i];
    const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
    ctx.beginPath();
    ctx.arc(pt.x * w, pt.y * h, isTip ? radius * 1.25 : radius, 0, Math.PI * 2);
    ctx.fillStyle = isTip ? '#38B2AC' : '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#0B1616';
    ctx.stroke();
  }
}
