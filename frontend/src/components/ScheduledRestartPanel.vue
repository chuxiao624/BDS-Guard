<template>
  <div class="panel-section">
    <div class="panel-title">
      <i class="ti ti-clock-bolt" />定时重启
    </div>

    <div class="sr-modes">
      <label
        v-for="opt in MODES"
        :key="opt.value"
        class="sr-mode"
        :class="{ active: editMode === opt.value }"
      >
        <input
          type="radio"
          name="srMode"
          :value="opt.value"
          :checked="editMode === opt.value"
          @change="onModeChange(opt.value)"
        />
        {{ opt.label }}
      </label>
    </div>

    <div v-if="editMode === 'interval'" class="sr-field">
      <label class="sr-label">每隔（分钟）</label>
      <input
        v-model.number="form.intervalMinutes"
        type="number"
        min="1"
        step="1"
        class="sr-input"
      />
    </div>

    <div v-if="editMode === 'daily'" class="sr-field">
      <label class="sr-label">每天时间</label>
      <input v-model="form.dailyTime" type="time" class="sr-input" />
    </div>

    <div v-if="editMode !== 'off'" class="sr-field">
      <label class="sr-label">提前公告（秒，0=不公告）</label>
      <input
        v-model.number="form.warnSeconds"
        type="number"
        min="0"
        step="1"
        class="sr-input"
      />
    </div>

    <div v-if="editMode !== 'off'" class="sr-actions">
      <button class="btn primary small" type="button" @click="save">
        <i class="ti ti-device-floppy" />保存
      </button>
      <span class="sr-next">{{ nextText }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { useBdsStore } from '@/stores/bds';
import type { ScheduledMode } from '@/types/api';
import { toast } from '@/utils/toast';

const bds = useBdsStore();

const MODES: { label: string; value: ScheduledMode }[] = [
  { label: '关闭', value: 'off' },
  { label: '按间隔', value: 'interval' },
  { label: '每天', value: 'daily' },
];

const editMode = ref<ScheduledMode>('off');
const editing = ref(false);
const form = reactive({
  intervalMinutes: 360,
  dailyTime: '04:00',
  warnSeconds: 30,
});

function syncFromStore() {
  if (editing.value) return;
  const sr = bds.scheduledRestart || { mode: 'off' };
  editMode.value = sr.mode;
  if (sr.intervalMinutes != null) form.intervalMinutes = sr.intervalMinutes;
  if (sr.dailyTime) form.dailyTime = sr.dailyTime;
  form.warnSeconds = sr.warnSeconds ?? 0;
}

watch(
  () => bds.scheduledRestart,
  () => syncFromStore(),
  { immediate: true, deep: true }
);

const nextText = ref('');
function updateNext() {
  const at = bds.nextScheduledAt;
  if (!at || editMode.value === 'off' || bds.scheduledRestart.mode === 'off') {
    nextText.value = '';
    return;
  }
  const d = new Date(at);
  const sameDay = d.toDateString() === new Date().toDateString();
  nextText.value =
    '下次: ' +
    (sameDay
      ? d.toLocaleTimeString('zh-CN', { hour12: false })
      : d.toLocaleString('zh-CN', { hour12: false }));
}
watch(
  [() => bds.nextScheduledAt, () => editMode.value],
  () => updateNext(),
  { immediate: true }
);

async function onModeChange(mode: ScheduledMode) {
  editing.value = true;
  editMode.value = mode;
  if (mode === 'off') {
    await save();
  }
}

async function save() {
  const payload: Record<string, unknown> = { mode: editMode.value };
  if (editMode.value === 'interval') {
    if (!form.intervalMinutes || form.intervalMinutes < 1) {
      toast('间隔分钟须 ≥ 1', 'error');
      return;
    }
    payload.intervalMinutes = form.intervalMinutes;
  } else if (editMode.value === 'daily') {
    if (!/^\d{1,2}:\d{2}$/.test(form.dailyTime)) {
      toast('请填写时间 HH:MM', 'error');
      return;
    }
    payload.dailyTime = form.dailyTime;
  }
  payload.warnSeconds = Math.max(0, form.warnSeconds || 0);
  try {
    await bds.patchConfig({ scheduledRestart: payload });
    editing.value = false;
    toast('定时重启已保存');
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

.sr-modes {
  display: flex; gap: 4px;
  background: var(--surface2); border-radius: 8px;
  padding: 3px; margin-bottom: 10px;
}
.sr-mode {
  flex: 1;
  display: flex; align-items: center; justify-content: center;
  gap: 4px; padding: 5px 6px;
  border-radius: 6px;
  font-size: 11.5px;
  color: var(--text2); cursor: pointer; font-weight: 500;
  transition: background .15s, color .15s;
}
.sr-mode:hover { color: var(--text); }
.sr-mode input { display: none; }
.sr-mode.active {
  background: var(--surface); color: var(--accent-text);
  box-shadow: 0 1px 2px rgba(0, 0, 0, .06);
}
:global(.dark) .sr-mode.active { background: var(--accent-bg); }

.sr-field { margin-bottom: 8px; }
.sr-label {
  display: block;
  font-size: 11px; color: var(--text3);
  margin-bottom: 4px; font-weight: 500;
}
.sr-input {
  width: 100%;
  background: var(--surface2);
  border: 1px solid var(--border2);
  border-radius: 6px;
  padding: 6px 10px;
  font-family: var(--mono);
  font-size: 12px;
  color: var(--text);
  outline: none;
  transition: border-color .15s;
}
.sr-input:focus { border-color: var(--accent); }

.sr-actions {
  display: flex; align-items: center; gap: 8px;
  margin-top: 8px;
}
.sr-next { font-size: 11px; color: var(--text3); font-family: var(--mono); }

.btn {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 6px 13px;
  border-radius: 8px;
  font-size: 12.5px; font-weight: 600;
  cursor: pointer;
  border: 1px solid var(--border);
  background: var(--surface); color: var(--text2);
  font-family: inherit;
  transition: all .15s;
}
.btn:hover:not(:disabled) {
  background: var(--surface2); color: var(--text);
  border-color: var(--border2);
}
.btn.primary {
  background: var(--accent); color: #fff;
  border-color: var(--accent);
}
.btn.primary:hover:not(:disabled) { opacity: .88; color: #fff; }
.btn.small { padding: 6px 12px; font-size: 12px; }
.btn i { font-size: 14px; }
</style>
