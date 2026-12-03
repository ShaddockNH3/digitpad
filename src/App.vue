<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import AppHeader from './components/AppHeader.vue';
import DrawCanvas from './components/DrawCanvas.vue';
import ModelInputPreview from './components/ModelInputPreview.vue';
import PredictionCard from './components/PredictionCard.vue';
import ProbabilityList from './components/ProbabilityList.vue';
import { useTheme } from './composables/useTheme';
import {
  DigitRecognizer,
  type ModelStatus,
  PredictionScheduler,
} from './ml/recognizer';

const { theme, toggleTheme } = useTheme();

const recognizer = new DigitRecognizer();
const status = ref<ModelStatus>('loading');
const loadProgress = ref<number | null>(null);
const errorHint = ref<string | null>(null);

const currentInput = ref<Float32Array | null>(null);
const probs = ref<number[] | null>(null);
let reqVersion = 0;

const statusText = computed(() => {
  if (status.value === 'ready') return '就绪';
  if (status.value === 'error') return errorHint.value ?? '加载失败 · 重试';
  if (
    loadProgress.value !== null &&
    loadProgress.value > 0 &&
    loadProgress.value < 1
  ) {
    return `模型 ${Math.round(loadProgress.value * 100)}%`;
  }
  return '模型加载中';
});

const scheduler = new PredictionScheduler({
  throttleMs: 120,
  onPredict: async () => {
    const input = currentInput.value;
    if (!input || !recognizer.isReady) return;
    const version = ++reqVersion;
    try {
      const result = await recognizer.infer(input);
      if (version === reqVersion && currentInput.value !== null) {
        probs.value = result;
      }
    } catch (err) {
      console.error('Inference failed:', err);
    }
  },
});

function handleInputChange(
  input: Float32Array | null,
  immediate: boolean,
): void {
  currentInput.value = input;
  if (!input) {
    reqVersion++;
    scheduler.cancel();
    probs.value = null;
    return;
  }
  if (recognizer.isReady) {
    scheduler.schedule(immediate);
  }
}

async function loadModel(): Promise<void> {
  if (typeof window.tf === 'undefined') {
    status.value = 'error';
    errorHint.value = 'tfjs 加载失败 · 点此刷新';
    return;
  }

  status.value = 'loading';
  loadProgress.value = null;
  errorHint.value = null;

  try {
    await recognizer.load('./model/model.json', (fraction) => {
      loadProgress.value = fraction;
    });
    status.value = 'ready';
    if (currentInput.value) {
      scheduler.schedule(true);
    }
  } catch (err) {
    console.error('Model load failed:', err);
    status.value = 'error';
    errorHint.value = '加载失败 · 重试';
  }
}

function handleRetry(): void {
  if (typeof window.tf === 'undefined') {
    window.location.reload();
    return;
  }
  void loadModel();
}

onMounted(() => {
  void loadModel();
});

onBeforeUnmount(() => {
  scheduler.cancel();
});
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <AppHeader
      :status="status"
      :status-text="statusText"
      :theme="theme"
      @retry="handleRetry"
      @toggle-theme="toggleTheme"
    />

    <main
      class="flex-1 w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 lg:py-6 flex flex-col gap-4 sm:gap-5 lg:grid lg:grid-cols-[minmax(0,500px)_minmax(0,1fr)] lg:gap-6 lg:items-start"
    >
      <DrawCanvas :theme="theme" @input-change="handleInputChange" />

      <div class="flex flex-col gap-4 min-w-0">
        <div class="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_148px] gap-3 sm:gap-4">
          <PredictionCard :probs="probs" />
          <ModelInputPreview :input="currentInput" />
        </div>

        <ProbabilityList :probs="probs" />
      </div>
    </main>

    <footer
      class="px-4 sm:px-6 lg:px-8 py-4 text-xs"
      :style="{
        borderTop: '1px solid var(--line-divider)',
        color: 'var(--muted-text)',
      }"
    >
      <div class="max-w-[1140px] mx-auto flex flex-wrap items-center justify-between gap-2">
        <span>本地推理 · 画面不出设备</span>
        <span>TF.js 4.22 · MIT</span>
      </div>
    </footer>
  </div>
</template>
