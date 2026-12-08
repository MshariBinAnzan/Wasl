import { ARABIC_SIGNS, ArabicSign, SIGN_BY_ID } from '../data/arabicSigns';

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export type RecognitionEngine = 'mediapipe-3d' | 'reference-match' | 'visual-fallback';

export interface SignPrediction {
  sign: ArabicSign;
  confidence: number;
  engine: RecognitionEngine;
}

export interface HandFeatures {
  /** Extension score [0..1] for each finger: 0 = tightly curled, 1 = straight */
  thumbExt: number;
  indexExt: number;
  middleExt: number;
  ringExt: number;
  pinkyExt: number;
  /** Partial curl/hook score [0..1]: high when finger is half-bent (e.g. ر, ج, ن) */
  indexHook: number;
  middleHook: number;
  /** Thumb orientation components in image space (y negative = up, y positive = down) */
  thumbDirX: number;
  thumbDirY: number;
  /** Thumb tip distance to palm/fingers normalized by palm length */
  thumbToPalm: number;
  thumbToIndexTip: number;
  thumbToMiddleTip: number;
  thumbToIndexPip: number;
  /** Inter-finger gaps normalized by palm length */
  indexMiddleGap: number;
  fourFingerSpread: number;
  /** Overall pointing direction of extended/dominant fingers */
  dominantVertical: number; // +1 = pointing up (-y), -1 = pointing down (+y), 0 = horizontal
  dominantHorizontal: number; // +1 = pointing sideways
  /** Index-middle crossing or tight stack indicator */
  indexMiddleCross: number;
  /** All tips clustered near thumb tip (هـ) */
  allTipsClustered: number;
  /** Palm scale for sanity checks */
  palmScale: number;
}

function dist(a: Point3D, b: Point3D): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z - b.z) * 0.65;
  return Math.hypot(dx, dy, dz);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function jointAngleDeg(a: Point3D, b: Point3D, c: Point3D): number {
  const bax = a.x - b.x;
  const bay = a.y - b.y;
  const baz = (a.z - b.z) * 0.5;
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;
  const bcz = (c.z - b.z) * 0.5;
  const mag1 = Math.hypot(bax, bay, baz);
  const mag2 = Math.hypot(bcx, bcy, bcz);
  if (mag1 < 1e-6 || mag2 < 1e-6) return 90;
  const cos = Math.max(-1, Math.min(1, (bax * bcx + bay * bcy + baz * bcz) / (mag1 * mag2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function fingerExtension(
  landmarks: Point3D[],
  mcpIdx: number,
  pipIdx: number,
  dipIdx: number,
  tipIdx: number,
  palmScale: number
): { ext: number; hook: number } {
  const wrist = landmarks[0];
  const mcp = landmarks[mcpIdx];
  const pip = landmarks[pipIdx];
  const dip = landmarks[dipIdx];
  const tip = landmarks[tipIdx];

  const pipAngle = jointAngleDeg(mcp, pip, dip);
  const dipAngle = jointAngleDeg(pip, dip, tip);
  const avgAngle = (pipAngle + dipAngle) * 0.5;

  const tipToWrist = dist(tip, wrist) / palmScale;
  const pipToWrist = dist(pip, wrist) / palmScale;
  const tipToMcp = dist(tip, mcp) / palmScale;

  const ratioScore = clamp01((tipToWrist - pipToWrist + 0.15) / 0.85);
  const angleScore = clamp01((avgAngle - 85) / 85);
  const reachScore = clamp01((tipToMcp - 0.35) / 0.65);

  const ext = clamp01(0.45 * angleScore + 0.35 * ratioScore + 0.2 * reachScore);

  // Hooked/curved finger: moderate angle (85-145 deg) and tip not tucked into palm
  const midAngleScore = 1 - Math.min(1, Math.abs(avgAngle - 118) / 45);
  const hook = clamp01(midAngleScore * clamp01((tipToMcp - 0.25) / 0.45));

  return { ext, hook };
}

/**
 * Extracts rotation/scale/handedness-invariant anatomical features from MediaPipe's 21 hand landmarks.
 */
export function extractHandFeatures(landmarks: Point3D[]): HandFeatures {
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const indexMcp = landmarks[5];
  const pinkyMcp = landmarks[17];
  const palmCenter: Point3D = {
    x: (wrist.x + indexMcp.x + middleMcp.x + pinkyMcp.x) / 4,
    y: (wrist.y + indexMcp.y + middleMcp.y + pinkyMcp.y) / 4,
    z: (wrist.z + indexMcp.z + middleMcp.z + pinkyMcp.z) / 4,
  };

  const palmScale = Math.max(0.05, dist(wrist, middleMcp));

  // Thumb
  const thumbCmc = landmarks[1];
  const thumbMcp = landmarks[2];
  const thumbIp = landmarks[3];
  const thumbTip = landmarks[4];
  const thumbAngle =
    (jointAngleDeg(thumbCmc, thumbMcp, thumbIp) + jointAngleDeg(thumbMcp, thumbIp, thumbTip)) * 0.5;
  const thumbReach = dist(thumbTip, indexMcp) / palmScale;
  const thumbExt = clamp01(
    0.55 * clamp01((thumbAngle - 112) / 56) + 0.45 * clamp01((thumbReach - 0.36) / 0.55)
  );

  const thumbVecX = thumbTip.x - thumbMcp.x;
  const thumbVecY = thumbTip.y - thumbMcp.y;
  const thumbVecMag = Math.max(1e-5, Math.hypot(thumbVecX, thumbVecY));
  const thumbDirX = Math.abs(thumbVecX) / thumbVecMag;
  const thumbDirY = thumbVecY / thumbVecMag; // negative = pointing up

  const index = fingerExtension(landmarks, 5, 6, 7, 8, palmScale);
  const middle = fingerExtension(landmarks, 9, 10, 11, 12, palmScale);
  const ring = fingerExtension(landmarks, 13, 14, 15, 16, palmScale);
  const pinky = fingerExtension(landmarks, 17, 18, 19, 20, palmScale);

  const thumbToPalm = dist(thumbTip, palmCenter) / palmScale;
  const thumbToIndexTip = dist(thumbTip, landmarks[8]) / palmScale;
  const thumbToMiddleTip = dist(thumbTip, landmarks[12]) / palmScale;
  const thumbToIndexPip = dist(thumbTip, landmarks[6]) / palmScale;

  const indexMiddleGap = dist(landmarks[8], landmarks[12]) / palmScale;
  const middleRingGap = dist(landmarks[12], landmarks[16]) / palmScale;
  const ringPinkyGap = dist(landmarks[16], landmarks[20]) / palmScale;
  const fourFingerSpread = (indexMiddleGap + middleRingGap + ringPinkyGap) / 3;

  // Dominant finger orientation (weighted by finger extension)
  const fingerPairs: Array<[number, number, number]> = [
    [5, 8, index.ext],
    [9, 12, middle.ext],
    [13, 16, ring.ext],
    [17, 20, pinky.ext],
  ];
  let sumVx = 0;
  let sumVy = 0;
  let weightSum = 0;
  for (const [m, t, w] of fingerPairs) {
    if (w > 0.25) {
      sumVx += (landmarks[t].x - landmarks[m].x) * w;
      sumVy += (landmarks[t].y - landmarks[m].y) * w;
      weightSum += w;
    }
  }
  if (weightSum < 0.1) {
    // Fallback to wrist -> middleMcp axis
    sumVx = middleMcp.x - wrist.x;
    sumVy = middleMcp.y - wrist.y;
  }
  const dirMag = Math.max(1e-5, Math.hypot(sumVx, sumVy));
  const dominantVertical = -sumVy / dirMag; // +1 = pointing up
  const dominantHorizontal = Math.abs(sumVx) / dirMag;

  // Crossed or tightly overlapping index + middle (ز)
  const tipGap2D = Math.hypot(landmarks[8].x - landmarks[12].x, landmarks[8].y - landmarks[12].y) / palmScale;
  const pipGap2D = Math.hypot(landmarks[6].x - landmarks[10].x, landmarks[6].y - landmarks[10].y) / palmScale;
  const indexMiddleCross = clamp01((pipGap2D - tipGap2D + 0.08) / 0.25);

  const avgTipToThumb =
    (dist(landmarks[8], thumbTip) +
      dist(landmarks[12], thumbTip) +
      dist(landmarks[16], thumbTip) +
      dist(landmarks[20], thumbTip)) /
    (4 * palmScale);
  const allTipsClustered = clamp01((0.72 - avgTipToThumb) / 0.42);

  return {
    thumbExt,
    indexExt: index.ext,
    middleExt: middle.ext,
    ringExt: ring.ext,
    pinkyExt: pinky.ext,
    indexHook: index.hook,
    middleHook: middle.hook,
    thumbDirX,
    thumbDirY,
    thumbToPalm,
    thumbToIndexTip,
    thumbToMiddleTip,
    thumbToIndexPip,
    indexMiddleGap,
    fourFingerSpread,
    dominantVertical,
    dominantHorizontal,
    indexMiddleCross,
    allTipsClustered,
    palmScale,
  };
}

function matchRange(value: number, target: number, tolerance = 0.32): number {
  const diff = Math.abs(value - target);
  return Math.exp(-(diff * diff) / (2 * tolerance * tolerance));
}

function weightedScore(checks: Array<[number, number]>): number {
  let num = 0;
  let den = 0;
  for (const [score, weight] of checks) {
    num += score * weight;
    den += weight;
  }
  return den > 0 ? num / den : 0;
}

/**
 * Computes similarity score [0..1] for each of the 38 Arabic Sign Language gestures
 * matching the exact hand postures shown in the user's Arabic chart.
 */
function scoreAllArabicSigns(f: HandFeatures): Record<string, number> {
  const fistFour = (1 - f.indexExt) * (1 - f.middleExt) * (1 - f.ringExt) * (1 - f.pinkyExt);
  const s: Record<string, number> = {};

  // ا (Alif): closed fist, thumb straight UP
  s.alif = weightedScore([
    [matchRange(f.thumbExt, 0.9, 0.28), 2.0],
    [matchRange(f.thumbDirY, -0.9, 0.35), 2.2],
    [matchRange(f.indexExt, 0.05, 0.25), 1.5],
    [matchRange(f.middleExt, 0.05, 0.25), 1.5],
    [matchRange(f.ringExt, 0.05, 0.25), 1.4],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.4],
  ]);

  // أ (Alif Hamza Above): same upward thumb pose as ا (slightly lower static prior)
  s.alif_hamza_above = s.alif * 0.92;
  // آ (Alif Madda): thumbs-up swept horizontally
  s.alif_madda = s.alif * 0.88;

  // إ (Alif Hamza Below): closed fist, thumb straight DOWN
  s.alif_hamza_below = weightedScore([
    [matchRange(f.thumbExt, 0.9, 0.28), 2.0],
    [matchRange(f.thumbDirY, 0.85, 0.38), 2.5],
    [matchRange(f.indexExt, 0.05, 0.25), 1.5],
    [matchRange(f.middleExt, 0.05, 0.25), 1.5],
    [matchRange(f.ringExt, 0.05, 0.25), 1.4],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.4],
  ]);

  // ب (Ba): index up, others curled, thumb tucked
  s.ba = weightedScore([
    [matchRange(f.indexExt, 0.95, 0.25), 2.4],
    [matchRange(f.dominantVertical, 0.88, 0.35), 1.6],
    [matchRange(f.middleExt, 0.05, 0.25), 1.6],
    [matchRange(f.ringExt, 0.05, 0.25), 1.5],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.5],
    [matchRange(f.thumbExt, 0.15, 0.3), 1.4],
  ]);

  // ت (Ta): index + middle up together, others curled
  s.ta = weightedScore([
    [matchRange(f.indexExt, 0.95, 0.25), 2.0],
    [matchRange(f.middleExt, 0.95, 0.25), 2.0],
    [matchRange(f.dominantVertical, 0.88, 0.35), 1.6],
    [matchRange(f.ringExt, 0.05, 0.25), 1.6],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.6],
    [matchRange(f.thumbExt, 0.15, 0.3), 1.3],
    [matchRange(f.indexMiddleGap, 0.16, 0.18), 1.2],
  ]);

  // ث (Tha): index + middle + ring up together
  s.tha = weightedScore([
    [matchRange(f.indexExt, 0.95, 0.25), 1.9],
    [matchRange(f.middleExt, 0.95, 0.25), 1.9],
    [matchRange(f.ringExt, 0.95, 0.25), 1.9],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.7],
    [matchRange(f.thumbExt, 0.18, 0.32), 1.3],
    [matchRange(f.indexMiddleGap, 0.18, 0.18), 1.0],
  ]);

  // ء (Hamza): 3 fingers up & spread slightly
  s.hamza = weightedScore([
    [matchRange(f.indexExt, 0.92, 0.26), 1.8],
    [matchRange(f.middleExt, 0.92, 0.26), 1.8],
    [matchRange(f.ringExt, 0.92, 0.26), 1.8],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.7],
    [matchRange(f.indexMiddleGap, 0.42, 0.22), 1.4],
  ]);

  // ج (Jeem): semi-curled 4 fingers + thumb slightly out
  s.jeem = weightedScore([
    [matchRange(f.indexHook, 0.8, 0.3), 1.6],
    [matchRange(f.middleHook, 0.8, 0.3), 1.6],
    [matchRange(f.indexExt, 0.4, 0.28), 1.4],
    [matchRange(f.middleExt, 0.4, 0.28), 1.4],
    [matchRange(f.ringExt, 0.35, 0.28), 1.2],
    [matchRange(f.pinkyExt, 0.35, 0.28), 1.2],
    [matchRange(f.thumbExt, 0.48, 0.32), 1.2],
  ]);

  // ح (Ha): curled fingers forward, thumb tucked under
  s.ha_h = weightedScore([
    [matchRange(f.indexExt, 0.25, 0.24), 1.5],
    [matchRange(f.middleExt, 0.25, 0.24), 1.5],
    [matchRange(f.ringExt, 0.22, 0.24), 1.4],
    [matchRange(f.pinkyExt, 0.22, 0.24), 1.4],
    [matchRange(f.thumbExt, 0.15, 0.25), 1.6],
    [matchRange(f.thumbToPalm, 0.35, 0.25), 1.3],
  ]);

  // خ (Kha): curved fist with thumb knuckle slightly raised on the side
  s.kha = weightedScore([
    [matchRange(f.indexExt, 0.26, 0.25), 1.5],
    [matchRange(f.middleExt, 0.26, 0.25), 1.5],
    [matchRange(f.ringExt, 0.24, 0.25), 1.4],
    [matchRange(f.pinkyExt, 0.24, 0.25), 1.4],
    [matchRange(f.thumbExt, 0.45, 0.28), 1.5],
    [matchRange(f.thumbDirY, -0.35, 0.4), 1.6],
  ]);

  // د (Dal): index + thumb extended horizontally facing side like beak
  s.dal = weightedScore([
    [matchRange(f.dominantHorizontal, 0.9, 0.32), 2.3],
    [matchRange(f.indexExt, 0.85, 0.3), 1.9],
    [matchRange(f.thumbExt, 0.78, 0.3), 1.7],
    [matchRange(f.middleExt, 0.08, 0.25), 1.6],
    [matchRange(f.ringExt, 0.05, 0.25), 1.4],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.4],
    [matchRange(f.thumbToIndexTip, 0.45, 0.28), 1.3],
  ]);

  // ذ (Thal): index + middle + thumb extended horizontally
  s.thal = weightedScore([
    [matchRange(f.dominantHorizontal, 0.9, 0.32), 2.2],
    [matchRange(f.indexExt, 0.88, 0.28), 1.8],
    [matchRange(f.middleExt, 0.88, 0.28), 1.8],
    [matchRange(f.thumbExt, 0.75, 0.3), 1.6],
    [matchRange(f.ringExt, 0.05, 0.25), 1.5],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.5],
  ]);

  // ر (Ra): hooked index finger pointing up/diagonal, others curled
  s.ra = weightedScore([
    [matchRange(f.indexHook, 0.9, 0.28), 2.3],
    [matchRange(f.indexExt, 0.55, 0.26), 1.6],
    [matchRange(f.middleExt, 0.05, 0.25), 1.6],
    [matchRange(f.ringExt, 0.05, 0.25), 1.5],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.5],
    [matchRange(f.thumbExt, 0.2, 0.3), 1.2],
  ]);

  // ز (Zay): index + middle raised & crossed/tightly angled
  s.zay = weightedScore([
    [matchRange(f.indexExt, 0.9, 0.28), 1.8],
    [matchRange(f.middleExt, 0.9, 0.28), 1.8],
    [matchRange(f.ringExt, 0.05, 0.25), 1.6],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.6],
    [matchRange(f.indexMiddleCross, 0.82, 0.3), 2.1],
  ]);

  // س (Seen): 4 fingers extended straight UP & together, thumb tucked across palm
  s.seen = weightedScore([
    [matchRange(f.indexExt, 0.95, 0.24), 1.8],
    [matchRange(f.middleExt, 0.95, 0.24), 1.8],
    [matchRange(f.ringExt, 0.95, 0.24), 1.8],
    [matchRange(f.pinkyExt, 0.92, 0.26), 1.8],
    [matchRange(f.thumbExt, 0.2, 0.32), 1.5],
    [matchRange(f.fourFingerSpread, 0.18, 0.14), 1.9],
    [matchRange(f.dominantVertical, 0.88, 0.35), 1.4],
  ]);

  // ش (Sheen): 4 fingers extended UP & SPREAD apart, thumb tucked
  s.sheen = weightedScore([
    [matchRange(f.indexExt, 0.95, 0.24), 1.8],
    [matchRange(f.middleExt, 0.95, 0.24), 1.8],
    [matchRange(f.ringExt, 0.95, 0.24), 1.8],
    [matchRange(f.pinkyExt, 0.92, 0.26), 1.8],
    [matchRange(f.thumbExt, 0.22, 0.32), 1.3],
    [matchRange(f.fourFingerSpread, 0.42, 0.16), 2.3],
    [matchRange(f.dominantVertical, 0.88, 0.35), 1.3],
  ]);

  // ك (Kaf): open palm facing forward, 4 fingers straight together (very close to س)
  s.kaf = s.seen * 0.95;

  // ص (Sad): tightly closed fist with thumb wrapped over fingers
  s.sad = weightedScore([
    [matchRange(f.indexExt, 0.04, 0.22), 1.8],
    [matchRange(f.middleExt, 0.04, 0.22), 1.8],
    [matchRange(f.ringExt, 0.04, 0.22), 1.8],
    [matchRange(f.pinkyExt, 0.04, 0.22), 1.8],
    [matchRange(f.thumbExt, 0.18, 0.28), 1.8],
    [matchRange(f.thumbToPalm, 0.35, 0.28), 1.5],
    [0.5 + 0.5 * fistFour, 1.0],
  ]);

  // ض (Dad): closed fist with thumb extended SIDEWAYS
  s.dad = weightedScore([
    [matchRange(f.thumbExt, 0.9, 0.28), 2.2],
    [matchRange(f.thumbDirX, 0.88, 0.32), 2.3],
    [matchRange(f.indexExt, 0.05, 0.24), 1.6],
    [matchRange(f.middleExt, 0.05, 0.24), 1.6],
    [matchRange(f.ringExt, 0.05, 0.24), 1.5],
    [matchRange(f.pinkyExt, 0.05, 0.24), 1.5],
  ]);

  // ط (Taa): index upright, thumb pinches toward middle/index PIP
  s.taa = weightedScore([
    [matchRange(f.indexExt, 0.92, 0.26), 2.0],
    [matchRange(f.middleExt, 0.15, 0.28), 1.4],
    [matchRange(f.ringExt, 0.06, 0.25), 1.4],
    [matchRange(f.pinkyExt, 0.06, 0.25), 1.4],
    [matchRange(f.thumbToMiddleTip, 0.32, 0.25), 1.7],
    [matchRange(f.thumbToIndexPip, 0.35, 0.25), 1.5],
  ]);

  // ظ (Dhaa): index up, thumb sideways out, middle slightly out
  s.dhaa = weightedScore([
    [matchRange(f.indexExt, 0.92, 0.26), 1.9],
    [matchRange(f.thumbExt, 0.82, 0.28), 1.7],
    [matchRange(f.middleExt, 0.45, 0.3), 1.7],
    [matchRange(f.ringExt, 0.08, 0.25), 1.4],
    [matchRange(f.pinkyExt, 0.08, 0.25), 1.4],
  ]);

  // ع (Ayn): index + middle horizontal & TOGETHER, thumb tucked
  s.ayn = weightedScore([
    [matchRange(f.dominantHorizontal, 0.9, 0.32), 2.3],
    [matchRange(f.indexExt, 0.92, 0.26), 1.9],
    [matchRange(f.middleExt, 0.92, 0.26), 1.9],
    [matchRange(f.ringExt, 0.05, 0.25), 1.5],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.5],
    [matchRange(f.thumbExt, 0.2, 0.3), 1.4],
    [matchRange(f.indexMiddleGap, 0.16, 0.16), 1.7],
  ]);

  // غ (Ghayn): index + middle horizontal & SPREAD apart (sideways V)
  s.ghayn = weightedScore([
    [matchRange(f.dominantHorizontal, 0.9, 0.32), 2.3],
    [matchRange(f.indexExt, 0.92, 0.26), 1.9],
    [matchRange(f.middleExt, 0.92, 0.26), 1.9],
    [matchRange(f.ringExt, 0.05, 0.25), 1.5],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.5],
    [matchRange(f.indexMiddleGap, 0.48, 0.2), 2.1],
  ]);

  // ف (Fa): index curved onto thumb in front of fist
  s.fa = weightedScore([
    [matchRange(f.thumbToIndexTip, 0.22, 0.2), 2.2],
    [matchRange(f.indexHook, 0.72, 0.3), 1.5],
    [matchRange(f.middleExt, 0.06, 0.25), 1.6],
    [matchRange(f.ringExt, 0.06, 0.25), 1.6],
    [matchRange(f.pinkyExt, 0.06, 0.25), 1.6],
  ]);

  // ق (Qaf): index + middle curved onto thumb
  s.qaf = weightedScore([
    [matchRange(f.thumbToIndexTip, 0.28, 0.22), 1.8],
    [matchRange(f.thumbToMiddleTip, 0.28, 0.22), 2.0],
    [matchRange(f.indexHook, 0.72, 0.3), 1.4],
    [matchRange(f.middleHook, 0.72, 0.3), 1.4],
    [matchRange(f.ringExt, 0.06, 0.25), 1.5],
    [matchRange(f.pinkyExt, 0.06, 0.25), 1.5],
  ]);

  // ل (Lam): index UP + thumb SIDEWAYS (L shape)
  s.lam = weightedScore([
    [matchRange(f.indexExt, 0.95, 0.24), 2.2],
    [matchRange(f.thumbExt, 0.92, 0.26), 2.1],
    [matchRange(f.thumbDirX, 0.85, 0.34), 1.6],
    [matchRange(f.dominantVertical, 0.85, 0.35), 1.5],
    [matchRange(f.middleExt, 0.05, 0.25), 1.6],
    [matchRange(f.ringExt, 0.05, 0.25), 1.6],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.6],
  ]);

  // م (Meem): pinky straight UP, others closed in fist
  s.meem = weightedScore([
    [matchRange(f.pinkyExt, 0.95, 0.24), 2.6],
    [matchRange(f.indexExt, 0.05, 0.25), 1.7],
    [matchRange(f.middleExt, 0.05, 0.25), 1.7],
    [matchRange(f.ringExt, 0.05, 0.25), 1.7],
    [matchRange(f.thumbExt, 0.18, 0.3), 1.4],
  ]);

  // ن (Noon): curved C-shape with index + thumb (open gap between tips)
  s.noon = weightedScore([
    [matchRange(f.indexHook, 0.85, 0.28), 2.0],
    [matchRange(f.thumbExt, 0.65, 0.3), 1.6],
    [matchRange(f.thumbToIndexTip, 0.45, 0.22), 1.8],
    [matchRange(f.middleExt, 0.08, 0.26), 1.4],
    [matchRange(f.ringExt, 0.08, 0.26), 1.4],
    [matchRange(f.pinkyExt, 0.08, 0.26), 1.4],
  ]);

  // هـ (Ha): all fingertips + thumb clustered together
  s.ha = weightedScore([
    [matchRange(f.allTipsClustered, 0.88, 0.28), 2.6],
    [matchRange(f.indexHook, 0.68, 0.3), 1.3],
    [matchRange(f.middleHook, 0.68, 0.3), 1.3],
    [matchRange(f.thumbExt, 0.48, 0.32), 1.2],
  ]);

  // و (Waw): O/circle loop with index + thumb, others slightly curled
  s.waw = weightedScore([
    [matchRange(f.thumbToIndexTip, 0.16, 0.18), 2.4],
    [matchRange(f.indexHook, 0.72, 0.3), 1.6],
    [matchRange(f.middleExt, 0.2, 0.3), 1.2],
    [matchRange(f.ringExt, 0.15, 0.3), 1.2],
    [matchRange(f.pinkyExt, 0.15, 0.3), 1.2],
    [matchRange(f.dominantHorizontal, 0.72, 0.38), 1.2],
  ]);

  // ؤ (Waw Hamza): same circular Waw shape tilted downward
  s.waw_hamza = s.waw * 0.9;

  // ي (Ya): thumb + pinky extended, middle 3 curled (Shaka sign)
  s.ya = weightedScore([
    [matchRange(f.thumbExt, 0.92, 0.26), 2.2],
    [matchRange(f.pinkyExt, 0.92, 0.26), 2.3],
    [matchRange(f.indexExt, 0.05, 0.25), 1.7],
    [matchRange(f.middleExt, 0.05, 0.25), 1.7],
    [matchRange(f.ringExt, 0.05, 0.25), 1.7],
  ]);

  // ئ / ى share the thumb+pinky handshape (differing only by motion in video)
  s.ya_hamza = s.ya * 0.9;
  s.alif_maqsura = s.ya * 0.88;

  // ة (Ta Marbuta): index + middle hooked over thumb
  s.ta_marbuta = weightedScore([
    [matchRange(f.indexHook, 0.8, 0.28), 1.8],
    [matchRange(f.middleHook, 0.8, 0.28), 1.8],
    [matchRange(f.thumbToIndexTip, 0.34, 0.22), 1.6],
    [matchRange(f.thumbToMiddleTip, 0.34, 0.22), 1.6],
    [matchRange(f.ringExt, 0.08, 0.25), 1.4],
    [matchRange(f.pinkyExt, 0.08, 0.25), 1.4],
  ]);

  // لا (Lam-Alif): index + pinky UP, middle/ring/thumb curled ("rock/horns")
  s.lam_alif = weightedScore([
    [matchRange(f.indexExt, 0.95, 0.24), 2.2],
    [matchRange(f.pinkyExt, 0.95, 0.24), 2.2],
    [matchRange(f.middleExt, 0.05, 0.25), 1.7],
    [matchRange(f.ringExt, 0.05, 0.25), 1.7],
    [matchRange(f.thumbExt, 0.18, 0.3), 1.7],
  ]);

  // ال (Al): index + middle + thumb extended (3-way)
  s.al = weightedScore([
    [matchRange(f.indexExt, 0.94, 0.25), 2.0],
    [matchRange(f.middleExt, 0.94, 0.25), 2.0],
    [matchRange(f.thumbExt, 0.9, 0.26), 2.0],
    [matchRange(f.dominantVertical, 0.82, 0.35), 1.4],
    [matchRange(f.ringExt, 0.05, 0.25), 1.6],
    [matchRange(f.pinkyExt, 0.05, 0.25), 1.6],
  ]);

  return s;
}

/**
 * Classifies MediaPipe 21 3D hand landmarks into ranked Arabic Sign Language predictions.
 */
export function classifyArslLandmarks(
  landmarks: Point3D[],
  topK = 5
): SignPrediction[] {
  const features = extractHandFeatures(landmarks);
  const rawScores = scoreAllArabicSigns(features);

  // Temperature-scaled softmax for crisp top-k probabilities
  const temperature = 0.085;
  const entries = ARABIC_SIGNS.map((sign) => ({
    sign,
    raw: rawScores[sign.id] ?? 0,
  }));

  const maxRaw = Math.max(...entries.map((e) => e.raw));
  const exps = entries.map((e) => ({
    sign: e.sign,
    exp: Math.exp((e.raw - maxRaw) / temperature),
    raw: e.raw,
  }));
  const sumExp = exps.reduce((acc, item) => acc + item.exp, 0) || 1;

  return exps
    .map((item) => ({
      sign: item.sign,
      confidence: Math.min(0.99, Math.max(0.01, item.exp / sumExp)),
      raw: item.raw,
    }))
    .sort((a, b) => b.raw - a.raw)
    .slice(0, topK)
    .map(({ sign, confidence }) => ({
      sign,
      confidence,
      engine: 'mediapipe-3d' as const,
    }));
}

export function getSignByIdSafe(id: string): ArabicSign {
  return SIGN_BY_ID[id] ?? ARABIC_SIGNS[0];
}
