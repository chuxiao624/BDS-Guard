export type ServerState =
  | 'stopped'
  | 'starting'
  | 'running'
  | 'stopping'
  | 'restarting';

export interface CrashRecord {
  time: number;
  exitCode: number | null;
  signal: string | null;
}

export type ScheduledMode = 'off' | 'interval' | 'daily';

export interface ScheduledRestart {
  mode: ScheduledMode;
  intervalMinutes?: number;
  dailyTime?: string;
  warnSeconds?: number;
}

export interface BdsState {
  state: ServerState;
  pid: number | null;
  startTime: number | null;
  uptime: number;
  players: string[];
  crashCount24h: number;
  crashHistory: CrashRecord[];
  autoRestart: boolean;
  hangDetection: boolean;
  scheduledRestart: ScheduledRestart;
  nextScheduledAt: number | null;
  bdsPath: string;
}

export interface PublicConfig {
  bdsPath?: string;
  host?: string;
  port?: number;
  autoRestart?: boolean;
  hangDetection?: boolean;
  hangTimeoutSec?: number;
  restartDelayMs?: number;
  scheduledRestart?: ScheduledRestart;
  crashLimit?: { count: number; windowMs: number };
  logBufferLines?: number;
  hasToken: boolean;
  hasAuth: boolean;
}

export type LogLevel = 'INFO' | 'WARN' | 'OK' | 'ERROR' | 'CMD' | string;

export interface LogEntry {
  time: number;
  level: LogLevel;
  msg: string;
}

export interface StatsData {
  cpu: number;
  memory: number;
  cores: number;
}

export interface AuthInfo {
  hasAuth: boolean;
  hasToken: boolean;
}
