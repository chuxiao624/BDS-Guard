<template>
  <div class="panel-section">
    <div class="panel-title">
      <i class="ti ti-shield-check" />自动重启
    </div>
    <div class="switch-row">
      <div>
        <div class="switch-label">崩溃自动重启</div>
        <div class="switch-sub">进程异常退出时重启</div>
      </div>
      <div class="sw" :class="{ on: bds.autoRestart }" @click="toggle('autoRestart')">
        <div class="sw-k" />
      </div>
    </div>
    <div class="switch-row">
      <div>
        <div class="switch-label">卡死检测</div>
        <div class="switch-sub">无输出超时后重启</div>
      </div>
      <div class="sw" :class="{ on: bds.hangDetection }" @click="toggle('hangDetection')">
        <div class="sw-k" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useBdsStore } from '@/stores/bds';
import { toast } from '@/utils/toast';

const bds = useBdsStore();

async function toggle(key: 'autoRestart' | 'hangDetection') {
  const next = !bds[key];
  try {
    await bds.patchConfig({ [key]: next });
  } catch (e) {
    toast('保存失败：' + (e as Error).message, 'error');
  }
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

.switch-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 6px 0; gap: 8px;
}
.switch-label { font-size: 12.5px; color: var(--text); font-weight: 500; }
.switch-sub { font-size: 11px; color: var(--text3); margin-top: 1px; }

.sw {
  width: 34px; height: 19px;
  background: var(--border2); border-radius: 99px;
  position: relative; cursor: pointer; flex-shrink: 0;
  transition: background .2s;
}
.sw.on { background: var(--green); }
.sw-k {
  width: 15px; height: 15px;
  background: #fff; border-radius: 50%;
  position: absolute; top: 2px; left: 2px;
  transition: transform .2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, .2);
}
.sw.on .sw-k { transform: translateX(15px); }
</style>
