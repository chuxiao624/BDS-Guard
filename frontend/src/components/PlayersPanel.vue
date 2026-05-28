<template>
  <div class="panel-section">
    <div class="panel-title">
      <i class="ti ti-users" />在线玩家
    </div>
    <div v-if="!bds.players.length" class="empty">无玩家在线</div>
    <div v-else class="player-list">
      <div v-for="name in bds.players" :key="name" class="player-item">
        <div class="player-avatar">{{ name.charAt(0).toUpperCase() }}</div>
        <span class="player-name">{{ name }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useBdsStore } from '@/stores/bds';
const bds = useBdsStore();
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

.player-list { padding: 6px 0; }
.player-item {
  display: flex; align-items: center; gap: 8px;
  padding: 5px 0;
}
.player-avatar {
  width: 22px; height: 22px;
  border-radius: 5px;
  background: var(--accent-bg);
  color: var(--accent-text);
  display: flex; align-items: center; justify-content: center;
  font-size: 10px; font-weight: 700;
  flex-shrink: 0;
}
.player-name { font-size: 12.5px; color: var(--text); font-weight: 500; }
.empty {
  font-size: 11.5px; color: var(--text3);
  padding: 4px 0; font-style: italic;
}
</style>
