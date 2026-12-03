import type { InkBounds } from './stroke';

export const MODEL_SIDE = 28;
export const DIGIT_BOX = 20;
export const MODEL_CENTER = 13.5;
export const MASS_THRESHOLD = 0.06;

export interface DigitPrediction {
  digit: number;
  prob: number;
}

/**
 * 按像素灰度质心将 28×28 图像居中平移（对齐 MNIST 训练集分布）。
 */
export function centerByMass(
  img: Float32Array,
  side = MODEL_SIDE,
  center = MODEL_CENTER,
  threshold = MASS_THRESHOLD,
): Float32Array | null {
  let mass = 0;
  let mx = 0;
  let my = 0;

  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const v = img[y * side + x];
      if (v > threshold) {
        mass += v;
        mx += x * v;
        my += y * v;
      }
    }
  }

  if (mass <= 0) {
    return null;
  }

  const dx = Math.round(center - mx / mass);
  const dy = Math.round(center - my / mass);
  if (dx === 0 && dy === 0) {
    return img;
  }

  const out = new Float32Array(side * side);
  for (let y = 0; y < side; y++) {
    const ty = y + dy;
    if (ty < 0 || ty >= side) continue;
    for (let x = 0; x < side; x++) {
      const tx = x + dx;
      if (tx < 0 || tx >= side) continue;
      out[ty * side + tx] = img[y * side + x];
    }
  }
  return out;
}

/**
 * 从画布裁剪墨迹区域，等比缩进 20×20 后再按质心居中到 28×28 Float32Array。
 */
export function extractCenteredInput(
  sourceCanvas: HTMLCanvasElement,
  bounds: InkBounds,
  scratchCanvas?: HTMLCanvasElement,
): Float32Array | null {
  const scale = DIGIT_BOX / Math.max(bounds.sw, bounds.sh);
  const dw = Math.max(2, Math.round(bounds.sw * scale));
  const dh = Math.max(2, Math.round(bounds.sh * scale));

  const tmp = scratchCanvas ?? document.createElement('canvas');
  if (tmp.width !== dw || tmp.height !== dh) {
    tmp.width = dw;
    tmp.height = dh;
  }

  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  if (!tctx) return null;

  tctx.clearRect(0, 0, dw, dh);
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(
    sourceCanvas,
    bounds.sx,
    bounds.sy,
    bounds.sw,
    bounds.sh,
    0,
    0,
    dw,
    dh,
  );

  const data = tctx.getImageData(0, 0, dw, dh).data;
  const img = new Float32Array(MODEL_SIDE * MODEL_SIDE);
  const ox = Math.round((MODEL_SIDE - dw) / 2);
  const oy = Math.round((MODEL_SIDE - dh) / 2);

  for (let y = 0; y < dh; y++) {
    const ty = oy + y;
    if (ty < 0 || ty >= MODEL_SIDE) continue;
    for (let x = 0; x < dw; x++) {
      const tx = ox + x;
      if (tx < 0 || tx >= MODEL_SIDE) continue;
      img[ty * MODEL_SIDE + tx] = data[(y * dw + x) * 4 + 3] / 255;
    }
  }

  return centerByMass(img);
}

/**
 * 数值稳定的 Softmax。
 */
export function softmax(values: readonly number[]): number[] {
  if (values.length === 0) return [];
  const maxVal = Math.max(...values);
  const exps = values.map((v) => Math.exp(v - maxVal));
  const sum = exps.reduce((acc, v) => acc + v, 0);
  if (sum <= 0) {
    return values.map(() => 1 / values.length);
  }
  return exps.map((v) => v / sum);
}

/**
 * 校验模型输出是否为概率分布，否则补做一次 Softmax。
 */
export function normalizeProbabilities(raw: readonly number[]): number[] {
  const sum = raw.reduce((acc, v) => acc + v, 0);
  return Math.abs(sum - 1) > 0.05 ? softmax(raw) : [...raw];
}

/**
 * 提取置信度最高的前 N 个数字预测。
 */
export function getTopPredictions(
  probs: readonly number[],
  count = 3,
): DigitPrediction[] {
  return probs
    .map((prob, digit) => ({ digit, prob }))
    .sort((a, b) => b.prob - a.prob)
    .slice(0, count);
}
