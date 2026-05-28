<template>
  <div class="stats-row">
    <div class="stat">
      <div class="stat-label"><i class="ti ti-cpu" />CPU</div>
      <div class="stat-value">
        <span>{{ cpuText }}</span><span class="unit">%</span>
      </div>
      <div class="stat-sub">{{ coresText }}</div>
    </div>
    <div class="stat">
      <div class="stat-label"><i class="ti ti-database" />内存</div>
      <div class="stat-value">
        <span>{{ memText }}</span><span class="unit"> MB</span>
      </div>
      <div class="stat-sub">BDS 进程</div>
    </div>
    <div class="stat">
      <div class="stat-label"><i class="ti ti-users" />在线玩家</div>
      <div class="stat-value green">{{ bds.players.length }}</div>
      <div class="stat-sub">{{ bds.players.length ? bds.players.join(', ') : '—' }}</div>
    </div>
    <div class="stat">
      <div class="stat-label"><i class="ti ti-alert-triangle" />崩溃次数</div>
      <div class="stat-value amber">{{ bds.crashCount24h }}</div>
      <div class="stat-sub">过去 24h</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useBdsStore } from '@/stores/bds';

const bds = useBdsStore();
const cpuText = computed(() => bds.stats ? bds.stats.cpu.toFixed(1) : '—');
const memText = computed(() => bds.stats ? (bds.stats.memory / 1048576).toFixed(0) : '—');
const coresText = computed(() => bds.stats ? `${bds.stats.cores} 核心` : '—');
</script>

<style scoped>
.stats-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1px;
  background: var(--border);
  border-bottom: 1px solid var(--border);
}
.stat {
  background: var(--surface);
  padding: 13px 18px;
  transition: background .2s;
}
.stat-label {
  font-size: 11px; color: var(--text3); font-weight: 600;
  text-transform: uppercase; letter-spacing: .5px;
  margin-bottom: 4px;
  display: flex; align-items: center; gap: 5px;
}
.stat-label i { font-size: 14px; }
.stat-value {
  font-size: 20px; font-weight: 700; color: var(--text);
  letter-spacing: -.5px; line-height: 1;
}
.stat-value.green { color: var(--green); }
.stat-value.amber { color: var(--amber); }
.stat-value .unit { font-size: 13px; font-weight: 500; }
.stat-sub { font-size: 11px; color: var(--text3); margin-top: 3px; }

@media (max-width: 768px) {
  .stats-row { grid-template-columns: 1fr 1fr; }
  .stat { padding: 11px 14px; }
  .stat-value { font-size: 18px; }
}
@media (max-width: 480px) {
  .stat-label { font-size: 10px; }
  .stat-value { font-size: 16px; }
}
</style>
