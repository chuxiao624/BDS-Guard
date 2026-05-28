<template>
  <div class="shell">
    <AppSidebar />
    <div class="main">
      <TopBar />
      <div class="content">
        <StatsRow class="stats-cell" />
        <LogConsole class="console-cell" />
        <RightPanel class="right-cell" />
        <BottomBar class="bottom-cell" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { useBdsStore } from '@/stores/bds';
import AppSidebar from '@/components/AppSidebar.vue';
import TopBar from '@/components/TopBar.vue';
import StatsRow from '@/components/StatsRow.vue';
import LogConsole from '@/components/LogConsole.vue';
import RightPanel from '@/components/RightPanel.vue';
import BottomBar from '@/components/BottomBar.vue';

const bds = useBdsStore();

onMounted(() => bds.bindWs());
onBeforeUnmount(() => bds.unbindWs());
</script>

<style scoped>
.shell {
  display: flex;
  height: 100vh;
  min-height: 640px;
}
.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-width: 0;
}
.content {
  flex: 1;
  display: grid;
  grid-template-rows: auto 1fr auto;
  grid-template-columns: 1fr 280px;
  overflow: hidden;
}
.stats-cell  { grid-column: 1 / -1; grid-row: 1; }
.console-cell { grid-column: 1;     grid-row: 2; min-width: 0; min-height: 0; }
.right-cell   { grid-column: 2;     grid-row: 2; }
.bottom-cell  { grid-column: 1 / -1; grid-row: 3; }

@media (max-width: 900px) {
  .shell > :deep(.sidebar) { display: none; }
}

@media (max-width: 768px) {
  .content {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto auto auto;
    overflow-y: auto;
    overflow-x: hidden;
  }
  .stats-cell, .console-cell, .right-cell, .bottom-cell {
    grid-column: 1;
    grid-row: auto;
  }
  .console-cell { min-height: 55vh; }
}
</style>
