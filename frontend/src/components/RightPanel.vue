<template>
  <div class="sidebar-right">
    <ServerInfoPanel />
    <AutoRestartPanel />
    <ScheduledRestartPanel />
    <PlayersPanel />
    <CrashHistoryPanel />
  </div>
</template>

<script setup lang="ts">
import ServerInfoPanel from './ServerInfoPanel.vue';
import AutoRestartPanel from './AutoRestartPanel.vue';
import ScheduledRestartPanel from './ScheduledRestartPanel.vue';
import PlayersPanel from './PlayersPanel.vue';
import CrashHistoryPanel from './CrashHistoryPanel.vue';
</script>

<style scoped>
.sidebar-right {
  background: var(--surface);
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  transition: background .2s;
}

@media (max-width: 768px) {
  .sidebar-right { border-right: none; }
}
</style>
