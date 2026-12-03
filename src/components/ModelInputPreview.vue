<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { MODEL_SIDE } from '../core/preprocess';

const props = defineProps<{
  input: Float32Array | null;
}>();

const previewEl = ref<HTMLCanvasElement | null>(null);

function renderPreview(): void {
  const cv = previewEl.value;
  if (!cv) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, MODEL_SIDE, MODEL_SIDE);

  if (!props.input) return;

  const imgData = ctx.createImageData(MODEL_SIDE, MODEL_SIDE);
  const { data } = imgData;
  for (let i = 0; i < MODEL_SIDE * MODEL_SIDE; i++) {
    const val = Math.round(Math.min(1, Math.max(0, props.input[i])) * 255);
    const offset = i * 4;
    data[offset] = val;
    data[offset + 1] = val;
    data[offset + 2] = val;
    data[offset + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
}

watch(() => props.input, renderPreview);
onMounted(renderPreview);
</script>

<template>
  <section class="ff-card p-4 flex flex-col items-center justify-between gap-2.5">
    <div class="w-full flex items-center justify-between text-xs">
      <span class="font-semibold">模型视角</span>
      <span class="tabular-nums" :style="{ color: 'var(--muted-text)' }">28×28</span>
    </div>

    <div
      class="w-20 h-20 rounded-lg overflow-hidden bg-black grid place-items-center"
      :style="{ border: '1px solid var(--line-divider)' }"
    >
      <canvas
        ref="previewEl"
        :width="MODEL_SIDE"
        :height="MODEL_SIDE"
        class="w-full h-full block"
        style="image-rendering: pixelated"
        aria-label="模型输入 28×28 质心居中预览"
      />
    </div>

    <span class="text-xs tabular-nums" :style="{ color: 'var(--muted-text)' }">
      质心居中
    </span>
  </section>
</template>
