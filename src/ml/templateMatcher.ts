import { ARABIC_SIGNS } from '../data/arabicSigns';
import { RecognitionEngine, SignPrediction } from './arslClassifier';

const GRID = 32;
const VEC_LEN = GRID * GRID;

interface VisualDescriptor {
  id: string;
  intensity: Float32Array;
  gradMag: Float32Array;
}

let cachedDescriptors: VisualDescriptor[] | null = null;
let loadingDescriptors: Promise<VisualDescriptor[]> | null = null;

function buildDescriptorFromCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): { intensity: Float32Array; gradMag: Float32Array } {
  // Sample down onto a 64x64 temporary canvas to find bounding box of non-white foreground
  const probeSize = 64;
  const probe = document.createElement('canvas');
  probe.width = probeSize;
  probe.height = probeSize;
  const pCtx = probe.getContext('2d', { willReadFrequently: true });
  if (!pCtx) {
    return { intensity: new Float32Array(VEC_LEN), gradMag: new Float32Array(VEC_LEN) };
  }
  pCtx.fillStyle = '#ffffff';
  pCtx.fillRect(0, 0, probeSize, probeSize);
  pCtx.drawImage(ctx.canvas, 0, 0, width, height, 0, 0, probeSize, probeSize);

  const pData = pCtx.getImageData(0, 0, probeSize, probeSize).data;
  let minX = probeSize;
  let minY = probeSize;
  let maxX = 0;
  let maxY = 0;
  let fgCount = 0;

  for (let y = 0; y < probeSize; y++) {
    for (let x = 0; x < probeSize; x++) {
      const idx = (y * probeSize + x) * 4;
      const lum = (pData[idx] * 0.299 + pData[idx + 1] * 0.587 + pData[idx + 2] * 0.114) / 255;
      if (lum < 0.92) {
        fgCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Fallback to full frame if almost uniform
  if (fgCount < 20 || maxX - minX < 4 || maxY - minY < 4) {
    minX = 0;
    minY = 0;
    maxX = probeSize - 1;
    maxY = probeSize - 1;
  }

  const sx = (minX / probeSize) * width;
  const sy = (minY / probeSize) * height;
  const sw = Math.max(1, ((maxX - minX + 1) / probeSize) * width);
  const sh = Math.max(1, ((maxY - minY + 1) / probeSize) * height);

  const norm = document.createElement('canvas');
  norm.width = GRID;
  norm.height = GRID;
  const nCtx = norm.getContext('2d', { willReadFrequently: true });
  if (!nCtx) {
    return { intensity: new Float32Array(VEC_LEN), gradMag: new Float32Array(VEC_LEN) };
  }
  nCtx.fillStyle = '#ffffff';
  nCtx.fillRect(0, 0, GRID, GRID);

  // Preserve aspect ratio centered in 32x32
  const scale = Math.min((GRID - 2) / sw, (GRID - 2) / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const dx = (GRID - dw) / 2;
  const dy = (GRID - dh) / 2;
  nCtx.drawImage(ctx.canvas, sx, sy, sw, sh, dx, dy, dw, dh);

  const img = nCtx.getImageData(0, 0, GRID, GRID).data;
  const raw = new Float32Array(VEC_LEN);
  let mean = 0;
  for (let i = 0; i < VEC_LEN; i++) {
    const p = i * 4;
    // Inverted luminance so foreground = higher positive values
    const val = 1 - (img[p] * 0.299 + img[p + 1] * 0.587 + img[p + 2] * 0.114) / 255;
    raw[i] = val;
    mean += val;
  }
  mean /= VEC_LEN;

  const intensity = new Float32Array(VEC_LEN);
  let normI = 0;
  for (let i = 0; i < VEC_LEN; i++) {
    const c = raw[i] - mean;
    intensity[i] = c;
    normI += c * c;
  }
  normI = Math.sqrt(normI) || 1;
  for (let i = 0; i < VEC_LEN; i++) {
    intensity[i] /= normI;
  }

  const gradMag = new Float32Array(VEC_LEN);
  let normG = 0;
  for (let y = 1; y < GRID - 1; y++) {
    for (let x = 1; x < GRID - 1; x++) {
      const i = y * GRID + x;
      const gx = raw[i + 1] - raw[i - 1];
      const gy = raw[i + GRID] - raw[i - GRID];
      const g = Math.hypot(gx, gy);
      gradMag[i] = g;
      normG += g * g;
    }
  }
  normG = Math.sqrt(normG) || 1;
  for (let i = 0; i < VEC_LEN; i++) {
    gradMag[i] /= normG;
  }

  return { intensity, gradMag };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function getReferenceDescriptors(): Promise<VisualDescriptor[]> {
  if (cachedDescriptors) return cachedDescriptors;
  if (loadingDescriptors) return loadingDescriptors;

  loadingDescriptors = (async () => {
    const descriptors: VisualDescriptor[] = [];
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return descriptors;

    await Promise.all(
      ARABIC_SIGNS.map(async (sign) => {
        try {
          const img = await loadImage(sign.image);
          canvas.width = img.naturalWidth || 220;
          canvas.height = img.naturalHeight || 220;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          const desc = buildDescriptorFromCanvas(ctx, canvas.width, canvas.height);
          descriptors.push({ id: sign.id, ...desc });
        } catch {
          // Ignore individual load errors
        }
      })
    );

    cachedDescriptors = descriptors;
    return descriptors;
  })();

  return loadingDescriptors;
}

function cosineDot(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i] * b[i];
  }
  return sum;
}

export interface TemplateMatchResult {
  topScore: number;
  predictions: SignPrediction[];
}

export async function matchAgainstReferenceTemplates(
  image: HTMLImageElement,
  engine: RecognitionEngine = 'reference-match',
  topK = 5
): Promise<TemplateMatchResult> {
  const descriptors = await getReferenceDescriptors();
  if (descriptors.length === 0) {
    return { topScore: 0, predictions: [] };
  }

  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth || image.width || 220;
  canvas.height = image.naturalHeight || image.height || 220;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { topScore: 0, predictions: [] };
  }
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const query = buildDescriptorFromCanvas(ctx, canvas.width, canvas.height);

  const scored = descriptors
    .map((ref) => {
      const iSim = cosineDot(query.intensity, ref.intensity);
      const gSim = cosineDot(query.gradMag, ref.gradMag);
      const sim = Math.max(0, 0.55 * iSim + 0.45 * gSim);
      const sign = ARABIC_SIGNS.find((s) => s.id === ref.id)!;
      return { sign, sim };
    })
    .sort((a, b) => b.sim - a.sim);

  const topScore = scored[0]?.sim ?? 0;
  const maxSim = topScore;
  const temp = 0.08;
  const exps = scored.slice(0, topK).map((s) => ({
    sign: s.sign,
    exp: Math.exp((s.sim - maxSim) / temp),
    sim: s.sim,
  }));
  const sumExp = exps.reduce((acc, item) => acc + item.exp, 0) || 1;

  const predictions: SignPrediction[] = exps.map((item) => ({
    sign: item.sign,
    confidence: topScore > 0.85 && item === exps[0]
      ? Math.min(0.99, Math.max(0.91, item.sim))
      : Math.min(0.95, Math.max(0.02, item.exp / sumExp)),
    engine,
  }));

  return { topScore, predictions };
}
