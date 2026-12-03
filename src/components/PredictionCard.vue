<script setup lang="ts">
import { computed } from 'vue';
import { getTopPredictions } from '../core/preprocess';

const props = defineProps<{
  probs: number[] | null;
}>();

const top3 = computed(() => {
  if (!props.probs) return [];
  return getTopPredictions(props.probs, 3);
});

const best = computed(() => top3.value[0] ?? null);
const isUncertain = computed(
  () => best.value !== null && best.value.prob < 0.55,
);
</script>

<template>
  <section class="ff-card p-5 flex items-center gap-5 min-w-0">
    <div
      class="text-7xl font-extrabold leading-none tabular-nums min-w-[1.05em] text-center transition-colors select-none"
      :style="{ color: best ? 'var(--btn-content)' : 'var(--dim-text)' }"
      aria-live="polite"
    >
      {{ best ? best.digit : '–' }}
    </div>

    <div class="flex-1 min-w-0 space-y-2">
      <div class="text-xs font-medium" :style="{ color: 'var(--muted-text)' }">
        识别结果
      </div>

      <div v-if="best" class="text-sm font-medium flex flex-wrap items-baseline gap-1.5">
        <span>置信度</span>
        <span
          class="text-lg font-bold tabular-nums"
          :style="{ color: 'var(--btn-content)' }"
        >
          {{ (best.prob * 100).toFixed(1) }}%
        </span>
        <span
          v-if="isUncertain"
          class="text-xs"
          :style="{ color: 'var(--muted-text)' }"
        >
          · 不太确定
        </span>
      </div>
      <div v-else class="text-sm" :style="{ color: 'var(--muted-text)' }">
        写一个数字试试
      </div>

      <div v-if="top3.length > 0" class="flex flex-wrap gap-1.5 pt-0.5">
        <span
          v-for="(item, idx) in top3"
          :key="item.digit"
          class="h-7 px-2.5 rounded-md text-xs inline-flex items-center gap-1 tabular-nums"
          :class="idx === 0 ? 'font-semibold' : ''"
          :style="
            idx === 0
              ? {
                  backgroundColor: 'var(--btn-regular-bg)',
                  color: 'var(--btn-content)',
                  borderBottom: '2px solid var(--primary)',
                }
              : {
                  backgroundColor: 'var(--page-bg)',
                  color: 'var(--muted-text)',
                }
          "
        >
          <span>{{ item.digit }}</span>
          <span class="opacity-80">{{ (item.prob * 100).toFixed(1) }}%</span>
        </span>
      </div>
    </div>
  </section>
</template>
