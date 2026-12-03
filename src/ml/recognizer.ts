import type * as TfNamespace from '@tensorflow/tfjs';
import { MODEL_SIDE, normalizeProbabilities } from '../core/preprocess';

declare global {
  interface Window {
    tf?: typeof TfNamespace;
  }
}

export type ModelStatus = 'loading' | 'ready' | 'error';

/**
 * 节流与防竞态推理调度器：
 * - 正在推理时收到新的请求，会记住是否要求 immediate（如抬笔定稿）
 * - 推理结束后自动补跑一次最新状态，防止丢失最后一帧
 * - 清空画布时可显式 cancel() 丢弃待执行任务
 */
export class PredictionScheduler {
  private readonly throttleMs: number;
  private readonly onPredict: () => Promise<void>;
  private busy = false;
  private nextAt = 0;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private pending = false;
  private pendingImmediate = false;

  constructor(options: {
    throttleMs?: number;
    onPredict: () => Promise<void>;
  }) {
    this.throttleMs = options.throttleMs ?? 120;
    this.onPredict = options.onPredict;
  }

  schedule(immediate = false): void {
    if (this.busy) {
      this.pending = true;
      this.pendingImmediate = this.pendingImmediate || immediate;
      return;
    }

    const now = performance.now();
    const wait = immediate ? 0 : Math.max(0, this.nextAt - now);
    if (wait > 0) {
      this.pending = true;
      this.pendingImmediate = this.pendingImmediate || immediate;
      if (this.timerId === null) {
        this.timerId = setTimeout(() => {
          this.timerId = null;
          if (!this.pending) return;
          const runImmediate = this.pendingImmediate;
          this.pending = false;
          this.pendingImmediate = false;
          this.schedule(runImmediate);
        }, wait);
      }
      return;
    }

    this.clearTimer();
    this.pending = false;
    this.pendingImmediate = false;
    this.nextAt = now + this.throttleMs;
    void this.execute();
  }

  cancel(): void {
    this.clearTimer();
    this.pending = false;
    this.pendingImmediate = false;
  }

  private clearTimer(): void {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private async execute(): Promise<void> {
    this.busy = true;
    try {
      await this.onPredict();
    } finally {
      this.busy = false;
      if (this.pending) {
        const runImmediate = this.pendingImmediate;
        this.pending = false;
        this.pendingImmediate = false;
        this.schedule(runImmediate);
      }
    }
  }
}

/**
 * 封装 TensorFlow.js GraphModel 加载、预热与内存安全推理。
 */
export class DigitRecognizer {
  private model: TfNamespace.GraphModel | null = null;

  get isReady(): boolean {
    return this.model !== null;
  }

  async load(
    modelUrl = './model/model.json',
    onProgress?: (fraction: number) => void,
  ): Promise<void> {
    const tf = window.tf;
    if (!tf) {
      throw new Error('TensorFlow.js 运行时未加载');
    }

    const loaded = await tf.loadGraphModel(modelUrl, { onProgress });
    await tf.ready();
    // 用全零张量预热一次，避免首笔手写时 WebGL/WASM 编译卡顿
    tf.tidy(() => {
      loaded.execute(tf.zeros([1, MODEL_SIDE, MODEL_SIDE, 1]));
    });
    this.model = loaded;
  }

  async infer(input: Float32Array): Promise<number[]> {
    const tf = window.tf;
    if (!tf || !this.model) {
      throw new Error('模型尚未就绪');
    }

    const x = tf.tensor4d(input, [1, MODEL_SIDE, MODEL_SIDE, 1]);
    let y: TfNamespace.Tensor | TfNamespace.Tensor[] | null = null;
    try {
      y = this.model.execute(x) as TfNamespace.Tensor | TfNamespace.Tensor[];
      const outputTensor = Array.isArray(y) ? y[0] : y;
      const raw = Array.from(outputTensor.dataSync());
      return normalizeProbabilities(raw);
    } finally {
      if (y) {
        if (Array.isArray(y)) {
          for (const tensor of y) tensor.dispose();
        } else {
          y.dispose();
        }
      }
      x.dispose();
    }
  }
}
