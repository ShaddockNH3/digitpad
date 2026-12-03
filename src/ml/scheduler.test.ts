import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PredictionScheduler } from './recognizer';

describe('PredictionScheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('在 busy 期间收到 immediate 请求后，推理结束应立即补跑最新一帧', async () => {
    let resolveFirst!: () => void;
    let callCount = 0;

    const scheduler = new PredictionScheduler({
      throttleMs: 120,
      onPredict: () => {
        callCount++;
        if (callCount === 1) {
          return new Promise<void>((resolve) => {
            resolveFirst = resolve;
          });
        }
        return Promise.resolve();
      },
    });

    scheduler.schedule(true);
    expect(callCount).toBe(1);

    // 首次推理尚未完成时抬笔触发 immediate=true
    scheduler.schedule(true);
    expect(callCount).toBe(1);

    resolveFirst();
    await Promise.resolve();
    await Promise.resolve();

    // 应当在没有额外等待 120ms 的情况下立刻补跑一次
    expect(callCount).toBe(2);
  });

  it('cancel() 应取消尚未触发的节流定时请求', async () => {
    let callCount = 0;
    const scheduler = new PredictionScheduler({
      throttleMs: 120,
      onPredict: async () => {
        callCount++;
      },
    });

    scheduler.schedule(true);
    await Promise.resolve();
    expect(callCount).toBe(1);

    scheduler.schedule(false);
    scheduler.cancel();
    vi.advanceTimersByTime(200);
    await Promise.resolve();

    expect(callCount).toBe(1);
  });
});
