<template>
  <aside class="sidebar">
    <div class="logo">
      <div class="logo-icon">B</div>
      <div>
        <div class="logo-name">BDS Guard</div>
        <div class="logo-sub">Watchdog v1.0</div>
      </div>
    </div>
    <nav>
      <div class="nav-section">监控</div>
      <div class="nav-item active">
        <i class="ti ti-device-desktop-analytics" />
        <span>控制台</span>
      </div>
      <div class="nav-item">
        <i class="ti ti-users" />
        <span>玩家</span>
        <span class="nav-badge">{{ bds.players.length }}</span>
      </div>
      <div class="nav-item">
        <i class="ti ti-refresh-alert" />
        <span>崩溃记录</span>
        <span class="nav-badge">{{ bds.crashCount24h }}</span>
      </div>
    </nav>
    <div class="sidebar-footer">
      <div class="theme-toggle" role="button" @click="theme.toggle()">
        <i class="ti ti-moon" />
        <span>深色模式</span>
        <div class="toggle-pill" :class="{ on: theme.isDark }">
          <div class="toggle-knob" />
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { useBdsStore } from '@/stores/bds';
import { useThemeStore } from '@/stores/theme';

const bds = useBdsStore();
const theme = useThemeStore();
</script>

<style scoped>
.sidebar {
  width: var(--sidebar-w);
  background: var(--sidebar);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  transition: background .2s, border-color .2s;
}
.logo {
  padding: 18px 16px 14px;
  display: flex;
  align-items: center;
  gap: 9px;
  border-bottom: 1px solid var(--border);
}
.logo-icon {
  width: 28px;
  height: 28px;
  background: var(--accent);
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  flex-shrink: 0;
}
.logo-name { font-weight: 700; font-size: 14px; color: var(--text); letter-spacing: -.3px; }
.logo-sub  { font-size: 10px; color: var(--text3); }

nav { padding: 10px 8px; flex: 1; }
.nav-section {
  font-size: 10px; color: var(--text3); font-weight: 600;
  letter-spacing: .6px; padding: 8px 8px 4px; text-transform: uppercase;
}
.nav-item {
  display: flex; align-items: center; gap: 8px;
  padding: 7px 10px; border-radius: 8px;
  color: var(--text2); font-size: 12.5px; font-weight: 500;
  margin-bottom: 1px;
  transition: background .15s, color .15s;
}
.nav-item.active { background: var(--accent-bg); color: var(--accent-text); }
.nav-item i { font-size: 16px; width: 18px; text-align: center; flex-shrink: 0; }
.nav-badge {
  margin-left: auto;
  background: var(--red-bg); color: var(--red-text);
  font-size: 10px; font-weight: 600;
  padding: 1px 6px; border-radius: 10px;
  min-width: 18px; text-align: center;
}

.sidebar-footer { padding: 10px 8px; border-top: 1px solid var(--border); }
.theme-toggle {
  display: flex; align-items: center; gap: 8px;
  padding: 7px 10px; border-radius: 8px; cursor: pointer;
  color: var(--text2); font-size: 12.5px; font-weight: 500;
  transition: background .15s;
}
.theme-toggle:hover { background: var(--surface2); color: var(--text); }
.theme-toggle i { font-size: 16px; }

.toggle-pill {
  width: 30px; height: 17px;
  background: var(--border2); border-radius: 99px;
  margin-left: auto; position: relative;
  transition: background .2s;
}
.toggle-pill.on { background: var(--accent); }
.toggle-knob {
  width: 13px; height: 13px;
  background: #fff; border-radius: 50%;
  position: absolute; top: 2px; left: 2px;
  transition: transform .2s;
}
.toggle-pill.on .toggle-knob { transform: translateX(13px); }
</style>
