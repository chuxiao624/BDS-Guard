<template>
  <div class="topbar">
    <div class="server-name">BDS 服务器</div>
    <div class="status-pill" :class="status.cls">
      <span class="dot" :class="{ pulse: status.pulse }" />
      {{ status.text }}
    </div>
    <div class="topbar-uptime">
      已运行 <span class="uptime">{{ uptimeText }}</span>
    </div>
    <div class="topbar-actions">
      <button class="btn icon-only mobile-only" type="button" title="切换主题" @click="theme.toggle()">
        <i :class="['ti', theme.isDark ? 'ti-sun' : 'ti-moon']" />
      </button>
      <button
        v-if="auth.hasAuth"
        class="btn icon-only"
        type="button"
        title="退出登录"
        @click="onLogout"
      >
        <i class="ti ti-logout" />
      </button>
      <button
        class="btn warning"
        type="button"
        :disabled="bds.isStopped || bds.inTransition"
        @click="run('restart', '重启')"
      >
        <i class="ti ti-refresh" />
        <span class="btn-text">重启</span>
      </button>
      <button
        class="btn danger"
        type="button"
        :disabled="bds.isStopped || bds.inTransition"
        @click="run('stop', '停止')"
      >
        <i class="ti ti-player-stop" />
        <span class="btn-text">停止</span>
      </button>
      <button
        class="btn primary"
        type="button"
        :disabled="!bds.isStopped"
        @click="run('start', '启动')"
      >
        <i class="ti ti-player-play" />
        <span class="btn-text">启动</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useBdsStore } from '@/stores/bds';
import { useThemeStore } from '@/stores/theme';
import { useAuthStore } from '@/stores/auth';
import { toast } from '@/utils/toast';
import type { ServerState } from '@/types/api';

const bds = useBdsStore();
const theme = useThemeStore();
const auth = useAuthStore();
const router = useRouter();

const STATUS_MAP: Record<ServerState, { cls: string; text: string; pulse: boolean }> = {
  running:    { cls: 'running',    text: '运行中', pulse: true  },
  stopped:    { cls: 'stopped',    text: '已停止', pulse: false },
  starting:   { cls: 'transition', text: '启动中', pulse: true  },
  stopping:   { cls: 'transition', text: '停止中', pulse: true  },
  restarting: { cls: 'transition', text: '重启中', pulse: true  },
};
const status = computed(() => STATUS_MAP[bds.serverState] || STATUS_MAP.stopped);

const tick = ref(Date.now());
let timer: number | null = null;
onMounted(() => { timer = window.setInterval(() => { tick.value = Date.now(); }, 1000); });
onBeforeUnmount(() => { if (timer) window.clearInterval(timer); });

const uptimeText = computed(() => {
  void tick.value;
  if (bds.serverState !== 'running' || !bds.startTime) return '—';
  const sec = Math.floor((Date.now() - bds.startTime) / 1000);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
});

async function run(kind: 'start' | 'stop' | 'restart', label: string) {
  try {
    if (kind === 'start') await bds.start();
    else if (kind === 'stop') await bds.stop();
    else await bds.restart();
    toast(`${label} 已发送`);
  } catch (e) {
    toast(`${label}失败：${(e as Error).message}`, 'error');
  }
}

async function onLogout() {
  await auth.logout();
  router.replace('/login');
}
</script>

<style scoped>
.topbar {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  padding: 0 20px;
  height: 52px;
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  transition: background .2s, border-color .2s;
}
.server-name { font-size: 14px; font-weight: 700; color: var(--text); }
.status-pill {
  display: flex; align-items: center; gap: 5px;
  padding: 3px 10px; border-radius: 99px;
  font-size: 11.5px; font-weight: 600;
}
.status-pill.running     { background: var(--green-bg); color: var(--green-text); }
.status-pill.stopped     { background: var(--red-bg);   color: var(--red-text);   }
.status-pill.transition  { background: var(--amber-bg); color: var(--amber-text); }
.dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex-shrink: 0; }
.dot.pulse { animation: pulse 1.5s ease-in-out infinite; }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .4; } }

.topbar-uptime { color: var(--text3); font-size: 12px; }
.uptime { color: var(--text); font-weight: 600; }

.topbar-actions { margin-left: auto; display: flex; gap: 6px; }

.btn {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 6px 13px;
  border-radius: 8px;
  font-size: 12.5px; font-weight: 600;
  cursor: pointer;
  border: 1px solid var(--border);
  background: var(--surface); color: var(--text2);
  transition: all .15s;
  font-family: inherit;
}
.btn:hover:not(:disabled) {
  background: var(--surface2); color: var(--text);
  border-color: var(--border2);
}
.btn:disabled { opacity: .4; cursor: not-allowed; }
.btn.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
.btn.primary:hover:not(:disabled) { opacity: .88; color: #fff; }
.btn.danger  { background: var(--red-bg);   color: var(--red-text);   border-color: transparent; }
.btn.danger:hover:not(:disabled)  { opacity: .85; color: var(--red-text); }
.btn.warning { background: var(--amber-bg); color: var(--amber-text); border-color: transparent; }
.btn.warning:hover:not(:disabled) { opacity: .85; color: var(--amber-text); }
.btn i { font-size: 15px; }
.btn.icon-only { padding: 6px 8px; }
.btn.icon-only i { margin: 0; }
.mobile-only { display: none; }

@media (max-width: 900px) { .mobile-only { display: inline-flex; } }
@media (max-width: 768px) {
  .topbar { padding: 0 12px; gap: 8px; }
  .server-name { font-size: 13px; }
  .topbar-uptime { display: none; }
}
@media (max-width: 480px) {
  .btn-text { display: none; }
  .topbar-actions .btn { padding: 7px 10px; gap: 3px; }
}
</style>
