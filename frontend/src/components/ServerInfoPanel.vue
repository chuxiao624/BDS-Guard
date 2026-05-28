<template>
  <div class="panel-section">
    <div class="panel-title">
      <i class="ti ti-info-circle" />服务器信息
    </div>
    <div class="info-row">
      <span class="info-key">状态</span>
      <span class="info-val" :class="statusInfo.cls">{{ statusInfo.text }}</span>
    </div>
    <div class="info-row">
      <span class="info-key">PID</span>
      <span class="info-val">{{ bds.pid ?? '—' }}</span>
    </div>
    <div class="info-row">
      <span class="info-key">HTTP 端口</span>
      <span class="info-val">{{ bds.config?.port ?? '—' }}</span>
    </div>
    <div class="info-row">
      <span class="info-key">启动时间</span>
      <span class="info-val">{{ startTimeText }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useBdsStore } from '@/stores/bds';
import type { ServerState } from '@/types/api';

const bds = useBdsStore();

const STATUS_MAP: Record<ServerState, { cls: string; text: string }> = {
  running:    { cls: 'green', text: '运行中' },
  stopped:    { cls: 'red',   text: '已停止' },
  starting:   { cls: 'amber', text: '启动中' },
  stopping:   { cls: 'amber', text: '停止中' },
  restarting: { cls: 'amber', text: '重启中' },
};
const statusInfo = computed(() => STATUS_MAP[bds.serverState] || STATUS_MAP.stopped);

const startTimeText = computed(() => {
  if (!bds.startTime) return '—';
  return new Date(bds.startTime).toLocaleTimeString('zh-CN', { hour12: false });
});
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
.info-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 4px 0; font-size: 12px;
}
.info-key { color: var(--text2); }
.info-val {
  color: var(--text); font-weight: 500;
  font-family: var(--mono); font-size: 11.5px;
}
.info-val.green { color: var(--green); }
.info-val.red   { color: var(--red);   }
.info-val.amber { color: var(--amber); }
</style>
