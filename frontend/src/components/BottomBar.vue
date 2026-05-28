<template>
  <div class="bottom-bar">
    <div class="bb-item">
      <div class="bb-dot" :class="{ off: !bds.connected }" />
      <span>{{ bds.connected ? 'WebSocket 已连接' : '连接断开，重连中…' }}</span>
    </div>
    <div class="bb-item">
      <i class="ti ti-shield" />
      崩溃上限 {{ crashLimit }}/{{ crashWindow }}
    </div>
    <div v-if="bds.bdsPath" class="bb-path">
      <i class="ti ti-folder" />
      <span>{{ bds.bdsPath }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useBdsStore } from '@/stores/bds';

const bds = useBdsStore();

const crashLimit = computed(() => bds.config?.crashLimit?.count ?? 5);
const crashWindow = computed(() => {
  const ms = bds.config?.crashLimit?.windowMs ?? 300000;
  return Math.round(ms / 60000) + 'min';
});
</script>

<style scoped>
.bottom-bar {
  background: var(--surface);
  border-top: 1px solid var(--border);
  padding: 6px 18px;
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 11px;
  color: var(--text3);
  overflow: hidden;
}
.bb-item {
  display: flex; align-items: center; gap: 4px; white-space: nowrap;
}
.bb-item i { font-size: 13px; }
.bb-dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--green); flex-shrink: 0;
}
.bb-dot.off { background: var(--red); }
.bb-path {
  margin-left: auto;
  display: flex; align-items: center; gap: 4px;
  min-width: 0; overflow: hidden; text-overflow: ellipsis;
}

@media (max-width: 768px) {
  .bottom-bar { padding: 6px 12px; font-size: 10.5px; gap: 10px; flex-wrap: wrap; }
  .bb-path { display: none; }
}
</style>
