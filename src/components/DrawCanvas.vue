<script setup lang="ts">
import { Trash2, Undo2 } from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { ThemeMode } from '../composables/useTheme';
import { extractCenteredInput } from '../core/preprocess';
import {
  computeInkBounds,
  drawStrokePath,
  type Point,
  type Stroke,
} from '../core/stroke';

const props = defineProps<{
  theme: ThemeMode;
}>();

const emit = defineEmits<{
  inputChange: [input: Float32Array | null, immediate: boolean];
}>();

const wrapEl = ref<HTMLDivElement | null>(null);
const canvasEl = ref<HTMLCanvasElement | null>(null);
const strokes = ref<Stroke[]>([]);
const liveStroke = ref<Stroke | null>(null);

let cssSize = 0;
let dpr = 1;
let lineWidthCss = 12;
let drawing = false;
let activePointerId: number | null = null;
let resizeObserver: ResizeObserver | null = null;
const scratchCanvas = document.createElement('canvas');

const isEmpty = computed(
  () => strokes.value.length === 0 && liveStroke.value === null,
);

function getInkColor(): string {
  if (typeof window === 'undefined') return '#261f20';
  return (
    getComputedStyle(document.documentElement)
      .getPropertyValue('--ink-color')
      .trim() || (props.theme === 'dark' ? '#f5eff0' : '#261f20')
  );
}

function redraw(): void {
  const cv = canvasEl.value;
  if (!cv || cssSize < 1) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;

  const inkColor = getInkColor();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssSize, cssSize);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = lineWidthCss;

  for (const stroke of strokes.value) {
    drawStrokePath(ctx, stroke, cssSize, lineWidthCss, inkColor);
  }
  if (liveStroke.value) {
    drawStrokePath(ctx, liveStroke.value, cssSize, lineWidthCss, inkColor);
  }
}

function fitCanvas(): void {
  const wrap = wrapEl.value;
  const cv = canvasEl.value;
  if (!wrap || !cv) return;

  const width = Math.round(wrap.getBoundingClientRect().width);
  const nextDpr = Math.min(window.devicePixelRatio || 1, 3);
  if (width < 1) return;
  if (width === cssSize && cv.width === Math.round(width * nextDpr)) return;

  cssSize = width;
  dpr = nextDpr;
  cv.width = Math.round(cssSize * dpr);
  cv.height = Math.round(cssSize * dpr);
  lineWidthCss = Math.max(6, cssSize * 0.05);
  redraw();
}

function emitCurrentInput(immediate: boolean): void {
  const cv = canvasEl.value;
  if (!cv) {
    emit('inputChange', null, immediate);
    return;
  }
  const bounds = computeInkBounds(
    strokes.value,
    liveStroke.value,
    cv.width,
    cv.height,
    lineWidthCss,
    cssSize,
  );
  if (!bounds) {
    emit('inputChange', null, immediate);
    return;
  }
  const input = extractCenteredInput(cv, bounds, scratchCanvas);
  emit('inputChange', input, immediate);
}

function toNormalizedPoint(cv: HTMLCanvasElement, e: PointerEvent): Point {
  const rect = cv.getBoundingClientRect();
  return {
    x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
    y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
  };
}

function handlePointerDown(e: PointerEvent): void {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (drawing) return;
  const cv = canvasEl.value;
  if (!cv) return;

  e.preventDefault();
  drawing = true;
  activePointerId = e.pointerId;
  try {
    cv.setPointerCapture(e.pointerId);
  } catch {
    // 某些模拟环境不支持 PointerCapture
  }

  liveStroke.value = [toNormalizedPoint(cv, e)];
  redraw();
  emitCurrentInput(false);
}

function handlePointerMove(e: PointerEvent): void {
  if (!drawing || e.pointerId !== activePointerId || !liveStroke.value) return;
  const cv = canvasEl.value;
  if (!cv) return;
  e.preventDefault();

  const p = toNormalizedPoint(cv, e);
  const last = liveStroke.value[liveStroke.value.length - 1];
  if (Math.hypot(p.x - last.x, p.y - last.y) * cssSize < 1.1) return;

  liveStroke.value.push(p);
  redraw();
  emitCurrentInput(false);
}

function handlePointerEnd(e: PointerEvent): void {
  if (!drawing || e.pointerId !== activePointerId) return;
  drawing = false;
  activePointerId = null;

  if (liveStroke.value && liveStroke.value.length > 0) {
    strokes.value = [...strokes.value, liveStroke.value];
  }
  liveStroke.value = null;
  redraw();
  emitCurrentInput(true);
}

function undo(): void {
  if (strokes.value.length === 0) return;
  strokes.value = strokes.value.slice(0, -1);
  redraw();
  emitCurrentInput(true);
}

function clear(): void {
  if (isEmpty.value) return;
  drawing = false;
  activePointerId = null;
  strokes.value = [];
  liveStroke.value = null;
  redraw();
  emit('inputChange', null, true);
}

function handleKeydown(e: KeyboardEvent): void {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undo();
  } else if (e.key === 'Escape') {
    clear();
  }
}

watch(
  () => props.theme,
  () => {
    requestAnimationFrame(redraw);
  },
);

onMounted(() => {
  if (wrapEl.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(fitCanvas);
    resizeObserver.observe(wrapEl.value);
  } else {
    window.addEventListener('resize', fitCanvas);
  }
  window.addEventListener('keydown', handleKeydown);
  fitCanvas();
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  window.removeEventListener('resize', fitCanvas);
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <section class="ff-card p-4 sm:p-5 flex flex-col justify-between gap-4">
    <div ref="wrapEl" class="relative aspect-square w-full ff-canvas-surface overflow-hidden">
      <canvas
        ref="canvasEl"
        class="absolute inset-0 w-full h-full block touch-none cursor-crosshair"
        aria-label="手写数字画板"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerEnd"
        @pointercancel="handlePointerEnd"
        @contextmenu.prevent
      />
      <div
        v-show="isEmpty"
        class="absolute inset-0 grid place-items-center pointer-events-none text-sm select-none"
        :style="{ color: 'var(--muted-text)' }"
      >
        手写 0–9
      </div>
    </div>

    <div class="flex items-center justify-between gap-3">
      <span class="text-xs" :style="{ color: 'var(--muted-text)' }">纯浏览器推理</span>
      <div class="flex items-center gap-2 shrink-0">
        <button
          type="button"
          class="ff-btn-ghost h-9 px-3.5 text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
          :disabled="strokes.length === 0"
          @click="undo"
        >
          <Undo2 class="w-4 h-4" />
          <span>撤销</span>
        </button>
        <button
          type="button"
          class="ff-btn-soft h-9 px-3.5 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          :disabled="isEmpty"
          @click="clear"
        >
          <Trash2 class="w-4 h-4" />
          <span>清空</span>
        </button>
      </div>
    </div>
  </section>
</template>
