import { useAuthStore } from '@/stores/auth';
import type { BdsState, PublicConfig, LogEntry, StatsData, CrashRecord } from '@/types/api';

export type WsMessage =
  | { type: 'init'; state: BdsState; config: PublicConfig; logs: LogEntry[] }
  | { type: 'log'; entry: LogEntry }
  | { type: 'state'; state: BdsState }
  | { type: 'players'; players: string[] }
  | { type: 'crash'; crash: CrashRecord }
  | { type: 'stats'; stats: StatsData };

type MsgHandler = (msg: WsMessage) => void;
type StatusHandler = (connected: boolean) => void;

class WsClient {
  private ws: WebSocket | null = null;
  private backoff = 1000;
  private closed = true;
  private msgHandlers = new Set<MsgHandler>();
  private statusHandlers = new Set<StatusHandler>();

  start(): void {
    if (!this.closed) return;
    this.closed = false;
    this.connect();
  }

  stop(): void {
    this.closed = true;
    if (this.ws) {
      try { this.ws.close(); } catch { /* ignore */ }
      this.ws = null;
    }
  }

  onMessage(cb: MsgHandler): () => void {
    this.msgHandlers.add(cb);
    return () => this.msgHandlers.delete(cb);
  }

  onStatus(cb: StatusHandler): () => void {
    this.statusHandlers.add(cb);
    return () => this.statusHandlers.delete(cb);
  }

  private connect(): void {
    if (this.closed) return;
    const auth = useAuthStore();
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const qs = auth.token ? '?token=' + encodeURIComponent(auth.token) : '';
    const url = `${proto}//${location.host}/ws${qs}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.addEventListener('open', () => {
      this.backoff = 1000;
      this.statusHandlers.forEach((cb) => cb(true));
    });
    ws.addEventListener('message', (ev) => {
      let msg: WsMessage;
      try {
        msg = JSON.parse(ev.data) as WsMessage;
      } catch {
        return;
      }
      this.msgHandlers.forEach((cb) => cb(msg));
    });
    ws.addEventListener('close', () => {
      this.ws = null;
      this.statusHandlers.forEach((cb) => cb(false));
      if (this.closed) return;
      setTimeout(() => this.connect(), this.backoff);
      this.backoff = Math.min(this.backoff * 1.5, 10000);
    });
    ws.addEventListener('error', () => {
      try { ws.close(); } catch { /* ignore */ }
    });
  }
}

export const wsClient = new WsClient();
