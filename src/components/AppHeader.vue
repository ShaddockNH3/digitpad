<script setup lang="ts">
import { ArrowUpRight, Moon, PenTool, Sun } from '@lucide/vue';
import type { ThemeMode } from '../composables/useTheme';
import type { ModelStatus } from '../ml/recognizer';

defineProps<{
  status: ModelStatus;
  statusText: string;
  theme: ThemeMode;
}>();

const emit = defineEmits<{
  retry: [];
  toggleTheme: [];
}>();
</script>

<template>
  <header class="ff-header sticky top-0 z-10 px-4 sm:px-6 lg:px-8 py-3.5">
    <div class="max-w-[1140px] mx-auto flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5 min-w-0">
        <PenTool
          class="w-5 h-5 shrink-0"
          :style="{ color: 'var(--primary)' }"
          aria-hidden="true"
        />
        <span class="text-lg font-bold tracking-tight">digitpad</span>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <button
          type="button"
          class="h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-opacity"
          :class="status === 'error' ? 'cursor-pointer hover:opacity-85' : 'cursor-default'"
          :style="{
            backgroundColor:
              status === 'ready'
                ? 'var(--status-ok-bg)'
                : status === 'error'
                  ? 'var(--status-err-bg)'
                  : 'var(--status-load-bg)',
            color:
              status === 'ready'
                ? 'var(--status-ok-fg)'
                : status === 'error'
                  ? 'var(--status-err-fg)'
                  : 'var(--status-load-fg)',
          }"
          @click="status === 'error' && emit('retry')"
        >
          <span
            class="w-1.5 h-1.5 rounded-full shrink-0"
            :class="status === 'loading' ? 'animate-pulse-dot' : ''"
            :style="{
              backgroundColor:
                status === 'ready'
                  ? 'var(--status-ok-dot)'
                  : status === 'error'
                    ? 'var(--status-err-fg)'
                    : 'var(--primary)',
            }"
          />
          <span>{{ statusText }}</span>
        </button>

        <button
          type="button"
          class="ff-btn-ghost w-8 h-8 grid place-items-center cursor-pointer"
          :aria-label="theme === 'dark' ? '切换浅色模式' : '切换深色模式'"
          :title="theme === 'dark' ? '切换浅色模式' : '切换深色模式'"
          @click="emit('toggleTheme')"
        >
          <Sun v-if="theme === 'dark'" class="w-4 h-4" />
          <Moon v-else class="w-4 h-4" />
        </button>

        <a
          href="https://github.com/ShaddockNH3/digitpad"
          target="_blank"
          rel="noopener noreferrer"
          class="ff-btn-ghost hidden sm:inline-flex items-center gap-1 h-8 px-3 text-xs font-medium whitespace-nowrap"
        >
          <span>GitHub</span>
          <ArrowUpRight class="w-3.5 h-3.5 opacity-75" />
        </a>
      </div>
    </div>
  </header>
</template>
