import { defineStore } from 'pinia';
import { apiPost, apiPatch } from '@/api/http';
import { wsClient, type WsMessage } from '@/api/ws';
import type {
  BdsState,
  CrashRecord,
  LogEntry,
  PublicConfig,
  ScheduledRestart,
  ServerState,
  StatsData,
} from '@/types/api';

const LOG_CAP = 2000;

interface BdsStoreState {
  connected: boolean;
  initLoaded: boolean;
  serverState: ServerState;
  pid: number | null;
  startTime: number | null;
  players: string[];
  crashCount24h: number;
  crashHistory: CrashRecord[];
  autoRestart: boolean;
  hangDetection: boolean;
  scheduledRestart: ScheduledRestart;
  nextScheduledAt: number | null;
  bdsPath: string;
  config: PublicConfig | null;
  logs: LogEntry[];
  stats: StatsData | null;
  _unsubs: Array<() => void>;
}

export const useBdsStore = defineStore('bds', {
  state: (): BdsStoreState => ({
    connected: false,
    initLoaded: false,
    serverState: 'stopped',
    pid: null,
    startTime: null,
    players: [],
    crashCount24h: 0,
    crashHistory: [],
    autoRestart: false,
    hangDetection: false,
    scheduledRestart: { mode: 'off' },
    nextScheduledAt: null,
    bdsPath: '',
    config: null,
    logs: [],
    stats: null,
    _unsubs: [],
  }),
  getters: {
    inTransition: (s) =>
      s.serverState === 'starting' ||
      s.serverState === 'stopping' ||
      s.serverState === 'restarting',
    isStopped: (s) => s.serverState === 'stopped',
    isRunning: (s) => s.serverState === 'running',
  },
  actions: {
    bindWs() {
      if (this._unsubs.length) return;
      this._unsubs.push(wsClient.onStatus((c) => { this.connected = c; }));
      this._unsubs.push(wsClient.onMessage((msg) => this.applyMessage(msg)));
      wsClient.start();
    },
    unbindWs() {
      this._unsubs.forEach((u) => u());
      this._unsubs = [];
      wsClient.stop();
    },
    applyMessage(msg: WsMessage) {
      switch (msg.type) {
        case 'init':
          this.applyState(msg.state);
          this.config = msg.config;
          this.logs = (msg.logs || []).slice(-LOG_CAP);
          this.initLoaded = true;
          break;
        case 'state':
          this.applyState(msg.state);
          break;
        case 'log':
          this.logs.push(msg.entry);
          if (this.logs.length > LOG_CAP) {
            this.logs.splice(0, this.logs.length - LOG_CAP);
          }
          break;
        case 'players':
          this.players = msg.players;
          break;
        case 'crash':
          this.crashHistory = [msg.crash, ...this.crashHistory].slice(0, 5);
          break;
        case 'stats':
          this.stats = msg.stats;
          break;
      }
    },
    applyState(s: BdsState) {
      this.serverState = s.state;
      this.pid = s.pid;
      this.startTime = s.startTime;
      this.players = s.players;
      this.crashCount24h = s.crashCount24h;
      this.crashHistory = s.crashHistory;
      this.autoRestart = s.autoRestart;
      this.hangDetection = s.hangDetection;
      this.scheduledRestart = s.scheduledRestart || { mode: 'off' };
      this.nextScheduledAt = s.nextScheduledAt;
      this.bdsPath = s.bdsPath;
    },
    clearLogs() {
      this.logs = [];
    },
    start() { return apiPost<{ ok: boolean }>('/start'); },
    stop() { return apiPost<{ ok: boolean }>('/stop'); },
    restart() { return apiPost<{ ok: boolean }>('/restart'); },
    sendCommand(cmd: string) {
      return apiPost<{ ok: boolean }>('/command', { cmd });
    },
    async patchConfig(patch: Record<string, unknown>) {
      const res = await apiPatch<{ ok: boolean; config: PublicConfig }>('/config', patch);
      if (res.config) this.config = res.config;
      return res;
    },
  },
});
