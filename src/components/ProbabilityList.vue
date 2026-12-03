<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  probs: number[] | null;
}>();

const bestDigit = computed(() => {
  if (!props.probs) return -1;
  let idx = 0;
  for (let i = 1; i < props.probs.length; i++) {
    if (props.probs[i] > props.probs[idx]) idx = i;
  }
  return idx;
});

function formatPct(digit: number): string {
  if (!props.probs) return '0.0%';
  return `${(props.probs[digit] * 100).toFixed(1)}%`;
}

function barWidth(digit: number): string {
  if (!props.probs) return '0%';
  const pct = props.probs[digit] * 100;
  return pct < 0.4 ? '0%' : `${pct.toFixed(1)}%`;
}
</script>

<template>
  <section class="ff-card p-5 flex-1 flex flex-col justify-center">
    <div class="flex items-center justify-between mb-3.5">
      <span class="text-sm font-semibold">十档概率</span>
      <span class="text-xs tabular-nums" :style="{ color: 'var(--muted-text)' }">0 – 9</span>
    </div>

    <div class="flex flex-col gap-2.5">
      <div
        v-for="digit in 10"
        :key="digit - 1"
        class="grid grid-cols-[18px_minmax(0,1fr)_48px] items-center gap-2.5"
      >
        <span
          class="text-xs text-center tabular-nums"
          :class="bestDigit === digit - 1 ? 'font-bold' : ''"
          :style="{ color: bestDigit === digit - 1 ? 'var(--btn-content)' : 'var(--muted-text)' }"
        >
          {{ digit - 1 }}
        </span>

        <span
          class="h-2.5 rounded-full overflow-hidden"
          :style="{ backgroundColor: 'var(--track-bg)' }"
        >
          <span
            class="block h-full rounded-full transition-[width,background-color] duration-200 ease-out"
            :style="{
              width: barWidth(digit - 1),
              backgroundColor: bestDigit === digit - 1 ? 'var(--primary)' : 'var(--bar-muted)',
            }"
          />
        </span>

        <span
          class="text-xs text-right tabular-nums"
          :class="bestDigit === digit - 1 ? 'font-bold' : ''"
          :style="{ color: bestDigit === digit - 1 ? 'var(--btn-content)' : 'var(--muted-text)' }"
        >
          {{ formatPct(digit - 1) }}
        </span>
      </div>
    </div>
  </section>
</template>
