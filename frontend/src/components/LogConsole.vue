<template>
  <div class="console-wrap">
    <div class="console-header">
      <i class="ti ti-terminal-2 header-icon" />
      <span class="console-header-title">服务器控制台</span>
      <span class="console-header-sub">{{ bds.logs.length }} 条日志</span>
      <label class="autoscroll-label">
        <input v-model="autoscroll" type="checkbox" />
        自动滚动
      </label>
      <button class="btn small" type="button" @click="bds.clearLogs()">
        <i class="ti ti-trash" />清空
      </button>
    </div>

    <div ref="logEl" class="console-log" @scroll="onUserScroll">
      <div
        v-for="(entry, i) in bds.logs"
        :key="i"
        class="log-line"
      >
        <span class="log-time">{{ fmtTime(entry.time) }}</span>
        <span :class="['log-level', 'lv-' + entry.level]">{{ entry.level }}</span>
        <span class="log-msg" v-html="ansiToHtml(entry.msg)" />
      </div>
    </div>

    <div class="console-input-row">
      <input
        ref="inputEl"
        v-model="cmd"
        class="cmd-input"
        :placeholder="bds.isStopped ? '服务器未运行' : '输入指令，如 say hello / list / stop …'"
        :disabled="bds.isStopped"
        autocomplete="off"
        @keydown.enter.prevent="onSend"
        @keydown.up.prevent="historyPrev"
        @keydown.down.prevent="historyNext"
      />
      <button class="btn primary send-btn" type="button" :disabled="bds.isStopped" @click="onSend">
        <i class="ti ti-send" />发送
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';
import { useBdsStore } from '@/stores/bds';
import { ansiToHtml } from '@/utils/ansi';
import { toast } from '@/utils/toast';

const bds = useBdsStore();

const cmd = ref('');
const autoscroll = ref(true);
const logEl = ref<HTMLDivElement | null>(null);
const inputEl = ref<HTMLInputElement | null>(null);

const history = ref<string[]>(JSON.parse(localStorage.getItem('cmdHistory') || '[]'));
const histIdx = ref(-1);

function fmtTime(t: number): string {
  const d = new Date(t);
  return (
    String(d.getHours()).padStart(2, '0') + ':' +
    String(d.getMinutes()).padStart(2, '0') + ':' +
    String(d.getSeconds()).padStart(2, '0')
  );
}

let userScrollingPaused = false;
function onUserScroll() {
  const el = logEl.value;
  if (!el) return;
  const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 30;
  userScrollingPaused = !atBottom;
}

watch(
  () => bds.logs.length,
  () => {
    if (!autoscroll.value || userScrollingPaused) return;
    nextTick(() => {
      const el = logEl.value;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
);

onMounted(() => {
  nextTick(() => {
    if (logEl.value) logEl.value.scrollTop = logEl.value.scrollHeight;
  });
});

async function onSend() {
  const v = cmd.value.trim();
  if (!v) return;
  try {
    const r = await bds.sendCommand(v);
    if (!r.ok) {
      toast('服务器未运行，命令未发送', 'error');
      return;
    }
    history.value = [v, ...history.value.filter((x) => x !== v)].slice(0, 50);
    localStorage.setItem('cmdHistory', JSON.stringify(history.value));
    histIdx.value = -1;
    cmd.value = '';
  } catch (e) {
    toast('发送失败：' + (e as Error).message, 'error');
  }
}

function historyPrev() {
  if (histIdx.value + 1 < history.value.length) {
    histIdx.value++;
    cmd.value = history.value[histIdx.value];
  }
}
function historyNext() {
  if (histIdx.value > 0) {
    histIdx.value--;
    cmd.value = history.value[histIdx.value];
  } else {
    histIdx.value = -1;
    cmd.value = '';
  }
}
</script>

<style scoped>
.console-wrap {
  background: var(--bg);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-width: 0;
  transition: background .2s;
}
.console-header {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  padding: 10px 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.header-icon { font-size: 15px; color: var(--accent); }
.console-header-title { font-size: 12.5px; font-weight: 600; color: var(--text); }
.console-header-sub { font-size: 11px; color: var(--text3); margin-left: auto; }
.autoscroll-label {
  font-size: 11px; color: var(--text3);
  display: flex; align-items: center; gap: 4px;
  margin-left: 8px; cursor: pointer;
}
.autoscroll-label input { cursor: pointer; }

.console-log {
  flex: 1;
  overflow-y: auto;
  padding: 12px 16px;
  font-family: var(--mono);
  font-size: 11.5px;
  line-height: 1.75;
  color: var(--text2);
  background: var(--surface2);
}
.log-line { display: flex; gap: 8px; align-items: baseline; }
.log-time { color: var(--text3); flex-shrink: 0; font-size: 10.5px; }
.log-level {
  flex-shrink: 0;
  font-size: 10px; font-weight: 700;
  padding: 1px 5px; border-radius: 4px;
  letter-spacing: .3px; min-width: 38px; text-align: center;
}
.lv-INFO  { background: var(--accent-bg); color: var(--accent-text); }
.lv-WARN  { background: var(--amber-bg);  color: var(--amber-text);  }
.lv-OK    { background: var(--green-bg);  color: var(--green-text);  }
.lv-ERROR { background: var(--red-bg);    color: var(--red-text);    }
.lv-CMD   { background: var(--surface);   color: var(--text2); border: 1px solid var(--border); }
.log-msg  { color: var(--text); word-break: break-word; white-space: pre-wrap; }

.console-input-row {
  padding: 10px 12px;
  background: var(--surface);
  border-top: 1px solid var(--border);
  display: flex; gap: 8px; flex-shrink: 0;
}
.cmd-input {
  flex: 1;
  background: var(--surface2);
  border: 1px solid var(--border2);
  border-radius: 8px;
  padding: 7px 12px;
  font-family: var(--mono);
  font-size: 12px;
  color: var(--text);
  outline: none;
  transition: border-color .15s;
}
.cmd-input:focus { border-color: var(--accent); }
.cmd-input::placeholder { color: var(--text3); }
.cmd-input:disabled { opacity: .5; }

.btn {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 7px 13px;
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
.btn.small { padding: 4px 9px; font-size: 11px; margin-left: 8px; }
.btn.small i { font-size: 13px; }

@media (max-width: 768px) {
  .console-wrap { border-right: none; border-bottom: 1px solid var(--border); }
  .console-log { font-size: 11.5px; line-height: 1.7; }
  .cmd-input { font-size: 13px; }
}
</style>
