<template>
  <div class="panel-section">
    <div class="panel-title">
      <i class="ti ti-alert-triangle" />崩溃记录
    </div>
    <div v-if="!bds.crashHistory.length" class="empty">暂无崩溃</div>
    <div v-else class="crash-log">
      <div v-for="(c, i) in bds.crashHistory" :key="i" class="crash-item">
        <div class="crash-dot" />
        <div class="crash-info">
          <div class="crash-code">{{ codeText(c) }}</div>
          <div class="crash-time">{{ timeText(c.time) }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useBdsStore } from '@/stores/bds';
import type { CrashRecord } from '@/types/api';

const bds = useBdsStore();

function timeText(t: number): string {
  return new Date(t).toLocaleTimeString('zh-CN', { hour12: false });
}
function codeText(c: CrashRecord): string {
  if (c.signal) return c.signal;
  if (c.exitCode !== null && c.exitCode !== undefined) return 'exit ' + c.exitCode;
  return 'unknown';
}
</script>

<style scoped>
.panel-section { padding: 14px 16px; border-bottom: 1px solid var(--border); }
.panel-title {
  font-size: 11px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .6px;
  color: var(--text3); margin-bottom: 10px;
  display: flex; align-items: center; gap: 6px;
}
.panel-title i { font-size: 14px; }

.crash-log { padding: 6px 0; }
.crash-item {
  display: flex; align-items: flex-start; gap: 8px;
  padding: 5px 0;
  border-bottom: 1px solid var(--border);
}
.crash-item:last-child { border-bottom: none; }
.crash-dot {
  width: 7px; height: 7px;
  border-radius: 50%;
  background: var(--red);
  flex-shrink: 0; margin-top: 4px;
}
.crash-info { flex: 1; min-width: 0; }
.crash-time { font-size: 11px; color: var(--text3); }
.crash-code {
  font-size: 11.5px; color: var(--red);
  font-family: var(--mono); font-weight: 600;
}
.empty {
  font-size: 11.5px; color: var(--text3);
  padding: 4px 0; font-style: italic;
}
</style>
