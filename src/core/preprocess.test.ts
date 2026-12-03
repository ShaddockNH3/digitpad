import { describe, expect, it } from 'vitest';
import {
  centerByMass,
  getTopPredictions,
  MODEL_SIDE,
  normalizeProbabilities,
  softmax,
} from './preprocess';
import { computeInkBounds } from './stroke';

describe('computeInkBounds', () => {
  it('在仅存在正在绘制的 liveStroke 时也应返回包围盒（修复首笔无法边写边猜的 Bug）', () => {
    const bounds = computeInkBounds(
      [],
      [
        { x: 0.25, y: 0.25 },
        { x: 0.5, y: 0.75 },
      ],
      400,
      400,
      20,
      400,
    );

    expect(bounds).not.toBeNull();
    expect(bounds?.sx).toBe(90); // (0.25 - 10/400) * 400
    expect(bounds?.sy).toBe(90); // (0.25 - 10/400) * 400
    expect(bounds?.sw).toBe(120); // 210 - 90
    expect(bounds?.sh).toBe(220); // 310 - 90
  });

  it('同时合并已落定 strokes 与 liveStroke 的范围', () => {
    const bounds = computeInkBounds(
      [[{ x: 0.1, y: 0.1 }]],
      [{ x: 0.9, y: 0.8 }],
      200,
      200,
      0,
      200,
    );

    expect(bounds).toEqual({
      sx: 20,
      sy: 20,
      sw: 160,
      sh: 140,
    });
  });

  it('空笔画时返回 null', () => {
    expect(computeInkBounds([], null, 400, 400, 16, 400)).toBeNull();
    expect(computeInkBounds([], [], 400, 400, 16, 400)).toBeNull();
  });
});

describe('centerByMass', () => {
  it('将偏置到左上角的墨迹按质心平移到 28×28 中心', () => {
    const img = new Float32Array(MODEL_SIDE * MODEL_SIDE);
    // 在 (2, 2) 放一个像素块，预期平移到 (14, 14)（Math.round(13.5 - 2) = 12）
    img[2 * MODEL_SIDE + 2] = 1.0;

    const centered = centerByMass(img);
    expect(centered).not.toBeNull();
    expect(centered?.[14 * MODEL_SIDE + 14]).toBe(1.0);
    expect(centered?.[2 * MODEL_SIDE + 2]).toBe(0);
  });

  it('忽略低于 0.06 阈值的噪点，全噪点时返回 null', () => {
    const img = new Float32Array(MODEL_SIDE * MODEL_SIDE);
    img[5 * MODEL_SIDE + 5] = 0.05;
    expect(centerByMass(img)).toBeNull();
  });
});

describe('softmax & normalizeProbabilities', () => {
  it('softmax 输出总和为 1 且对极大数值稳定', () => {
    const res = softmax([1000, 1001, 999]);
    const sum = res.reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 6);
    expect(res[1]).toBeGreaterThan(res[0]);
    expect(res[0]).toBeGreaterThan(res[2]);
  });

  it('概率和接近 1 时保持原值，否则自动做 softmax', () => {
    const alreadyProbs = [0.1, 0.9];
    expect(normalizeProbabilities(alreadyProbs)).toEqual(alreadyProbs);

    const logits = [2, 0, 0];
    const normalized = normalizeProbabilities(logits);
    expect(normalized.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
  });

  it('正确提取 Top-3 预测排序', () => {
    const probs = [0.05, 0.02, 0.7, 0.15, 0.08, 0, 0, 0, 0, 0];
    expect(getTopPredictions(probs, 3)).toEqual([
      { digit: 2, prob: 0.7 },
      { digit: 3, prob: 0.15 },
      { digit: 4, prob: 0.08 },
    ]);
  });
});
