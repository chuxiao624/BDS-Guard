'use strict';

const { spawn } = require('child_process');
const { EventEmitter } = require('events');
const path = require('path');
const fs = require('fs');

const MAX_CRASH_HISTORY = 20;
const ANSI_RE = /\x1B\[[0-9;]*[a-zA-Z]/g;
function stripAnsi(s) { return s.replace(ANSI_RE, ''); }

class BdsManager extends EventEmitter {
  constructor(config) {
    super();
    this.config = config;
    this.proc = null;
    this.state = 'stopped';
    this.startTime = null;
    this.logBuffer = [];
    this.players = new Set();
    this.crashHistory = [];
    this.recentRestarts = [];
    this.lastOutputTime = Date.now();
    this.intentionalStop = false;
    this.hangTimer = null;
    this.pendingRestart = null;
    this.startGracePeriod = null;
    this.lineCarry = { stdout: '', stderr: '' };
    this.scheduledTimer = null;
    this.scheduledWarnTimer = null;
    this.nextScheduledAt = null;
    this.scheduledInProgress = false;
  }

  start() {
    if (this.proc || this.state === 'starting' || this.state === 'running') {
      return false;
    }
    const bdsPath = this.config.bdsPath;
    if (!bdsPath || !fs.existsSync(bdsPath)) {
      this._log('ERROR', `bedrock_server 路径无效: ${bdsPath}`);
      this._setState('stopped');
      return false;
    }

    this._setState('starting');
    this.intentionalStop = false;
    this.players.clear();
    this.lastOutputTime = Date.now();
    this._clearStartGrace();

    try {
      this.proc = spawn(bdsPath, [], {
        cwd: path.dirname(bdsPath),
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch (err) {
      this._log('ERROR', `启动失败: ${err.message}`);
      this._setState('stopped');
      return false;
    }

    this.startTime = Date.now();
    this._log('OK', `BDS 启动，PID: ${this.proc.pid}`);

    this.proc.stdout.on('data', (buf) => this._onChunk(buf, 'stdout'));
    this.proc.stderr.on('data', (buf) => this._onChunk(buf, 'stderr'));
    this.proc.on('exit', (code, signal) => this._onExit(code, signal));
    this.proc.on('error', (err) => this._log('ERROR', `进程错误: ${err.message}`));

    if (this.config.hangDetection) this._startHangDetect();
    this._rescheduleScheduledRestart();

    const graceMs = this.config.startGraceMs || 3000;
    this.startGracePeriod = setTimeout(() => {
      this.startGracePeriod = null;
      if (this.state === 'starting') {
        this._log('INFO', `${graceMs / 1000}s 内未崩溃，视为已运行`);
        this._setState('running');
      }
    }, graceMs);
    return true;
  }

  sendCommand(cmd) {
    if (!this.proc || !this.proc.stdin || this.proc.stdin.destroyed) return false;
    try {
      this.proc.stdin.write(cmd + '\n');
      this._log('CMD', '> ' + cmd);
      return true;
    } catch (e) {
      this._log('ERROR', `发送命令失败: ${e.message}`);
      return false;
    }
  }

  async stop() {
    if (!this.proc) return;
    this.intentionalStop = true;
    this._cancelPendingRestart();
    this._clearScheduledRestart();
    this._setState('stopping');
    this._log('INFO', '正在停止 BDS…');
    this.sendCommand('stop');
    await this._waitExit(10000, true);
  }

  async restart() {
    this._cancelPendingRestart();
    this._clearScheduledRestart();
    if (this.proc) {
      this.intentionalStop = true;
      this._setState('restarting');
      this._log('INFO', '手动重启中…');
      this.sendCommand('stop');
      await this._waitExit(10000, true);
    }
    setTimeout(() => this.start(), 500);
  }

  updateConfig(patch) {
    Object.assign(this.config, patch);
    if (this.config.hangDetection && this.state === 'running') {
      this._startHangDetect();
    } else if (!this.config.hangDetection) {
      this._stopHangDetect();
    }
    if ('scheduledRestart' in patch) {
      this._rescheduleScheduledRestart();
    }
    this.emit('state', this.getState());
  }

  getState() {
    const now = Date.now();
    return {
      state: this.state,
      pid: this.proc ? this.proc.pid : null,
      startTime: this.startTime,
      uptime: this.state === 'running' && this.startTime ? now - this.startTime : 0,
      players: [...this.players],
      crashCount24h: this.crashHistory.filter((c) => now - c.time < 86400000).length,
      crashHistory: this.crashHistory.slice(0, 5),
      autoRestart: !!this.config.autoRestart,
      hangDetection: !!this.config.hangDetection,
      scheduledRestart: this.config.scheduledRestart || { mode: 'off' },
      nextScheduledAt: this.nextScheduledAt,
      bdsPath: this.config.bdsPath,
    };
  }

  // ─── internals ──────────────────────────────────────────────────────────

  _onChunk(buf, stream) {
    this.lastOutputTime = Date.now();
    const text = this.lineCarry[stream] + buf.toString('utf8');
    const lines = text.split(/\r?\n/);
    this.lineCarry[stream] = lines.pop();
    for (const line of lines) {
      if (line.length === 0) continue;
      this._handleLine(line, stream);
    }
  }

  _handleLine(line, stream) {
    const clean = stripAnsi(line);
    const level = stream === 'stderr' ? 'ERROR' : this._guessLevel(clean);
    this._log(level, line); // keep ANSI; UI colorizes
    this._parsePlayer(clean);
    if (
      this.state === 'starting' &&
      /Server started|已就绪|IPv4 supported|Server is ready|Listening on/i.test(clean)
    ) {
      this._clearStartGrace();
      this._setState('running');
    }
  }

  _guessLevel(line) {
    if (/\b(ERROR|Exception|crash|FATAL)\b/i.test(line)) return 'ERROR';
    if (/\bWARN(ING)?\b/i.test(line)) return 'WARN';
    if (/Server started\.|Saved the game|Changes to the level have been saved/i.test(line)) return 'OK';
    return 'INFO';
  }

  _parsePlayer(line) {
    const conn = line.match(/Player connected:\s*([^,]+?),\s*xuid:\s*([0-9]+)/i);
    if (conn) {
      this.players.add(conn[1].trim());
      this.emit('players', [...this.players]);
      return;
    }
    const disc = line.match(/Player disconnected:\s*([^,]+?),\s*xuid:\s*([0-9]+)/i);
    if (disc) {
      this.players.delete(disc[1].trim());
      this.emit('players', [...this.players]);
    }
  }

  _log(level, msg) {
    const entry = { time: Date.now(), level, msg };
    this.logBuffer.push(entry);
    const cap = this.config.logBufferLines || 1000;
    if (this.logBuffer.length > cap) this.logBuffer.splice(0, this.logBuffer.length - cap);
    this.emit('log', entry);
  }

  _setState(s) {
    if (this.state === s) return;
    this.state = s;
    this.emit('state', this.getState());
  }

  _onExit(code, signal) {
    this._stopHangDetect();
    this._clearStartGrace();
    this._clearScheduledRestart();
    const wasIntentional = this.intentionalStop;
    const exitedAt = Date.now();
    const proc = this.proc;
    this.proc = null;

    this._log(
      wasIntentional ? 'INFO' : 'ERROR',
      `BDS 退出 (code=${code}, signal=${signal || 'null'})`
    );

    if (!wasIntentional) {
      this.crashHistory.unshift({ time: exitedAt, exitCode: code, signal });
      if (this.crashHistory.length > MAX_CRASH_HISTORY) {
        this.crashHistory.length = MAX_CRASH_HISTORY;
      }
      this.emit('crash', this.crashHistory[0]);
    }

    // emit exit so awaiters can resolve
    this.emit('exit', { code, signal, intentional: wasIntentional });

    if (!wasIntentional && this.config.autoRestart) {
      this._scheduleAutoRestart();
    } else {
      this._setState('stopped');
    }
  }

  _scheduleAutoRestart() {
    const now = Date.now();
    const win = (this.config.crashLimit && this.config.crashLimit.windowMs) || 300000;
    const limit = (this.config.crashLimit && this.config.crashLimit.count) || 5;
    this.recentRestarts = this.recentRestarts.filter((t) => now - t < win);
    if (this.recentRestarts.length >= limit) {
      this._log('ERROR', `${win / 1000}s 内崩溃 ${limit} 次，停止自动重启`);
      this._setState('stopped');
      return;
    }
    this.recentRestarts.push(now);
    const delay = this.config.restartDelayMs || 3000;
    this._setState('restarting');
    this._log('WARN', `${delay / 1000}s 后自动重启 (${this.recentRestarts.length}/${limit})`);
    this.pendingRestart = setTimeout(() => {
      this.pendingRestart = null;
      this.start();
    }, delay);
  }

  _cancelPendingRestart() {
    if (this.pendingRestart) {
      clearTimeout(this.pendingRestart);
      this.pendingRestart = null;
    }
  }

  _clearStartGrace() {
    if (this.startGracePeriod) {
      clearTimeout(this.startGracePeriod);
      this.startGracePeriod = null;
    }
  }

  _startHangDetect() {
    this._stopHangDetect();
    const timeoutMs = (this.config.hangTimeoutSec || 300) * 1000;
    this.hangTimer = setInterval(() => {
      if (this.state !== 'running') return;
      if (Date.now() - this.lastOutputTime > timeoutMs) {
        this._log('ERROR', `${timeoutMs / 1000}s 无输出，判定卡死，强制重启`);
        this._stopHangDetect();
        if (this.proc) {
          // not intentional → let _onExit trigger auto-restart
          try { this.proc.kill(); } catch (_) {}
        }
      }
    }, Math.min(30000, timeoutMs / 2));
  }

  _stopHangDetect() {
    if (this.hangTimer) {
      clearInterval(this.hangTimer);
      this.hangTimer = null;
    }
  }

  _clearScheduledRestart() {
    if (this.scheduledTimer) {
      clearTimeout(this.scheduledTimer);
      this.scheduledTimer = null;
    }
    if (this.scheduledWarnTimer) {
      clearTimeout(this.scheduledWarnTimer);
      this.scheduledWarnTimer = null;
    }
    this.nextScheduledAt = null;
    this.scheduledInProgress = false;
  }

  _rescheduleScheduledRestart() {
    this._clearScheduledRestart();
    const sr = this.config.scheduledRestart;
    if (!sr || !sr.mode || sr.mode === 'off') {
      this.emit('state', this.getState());
      return;
    }
    if (!this.proc || (this.state !== 'running' && this.state !== 'starting')) {
      // wait until next start to schedule
      this.emit('state', this.getState());
      return;
    }

    let fireAt = null;
    const now = Date.now();
    if (sr.mode === 'interval') {
      const minutes = Number(sr.intervalMinutes);
      if (!Number.isFinite(minutes) || minutes <= 0) {
        this.emit('state', this.getState());
        return;
      }
      const base = this.startTime || now;
      fireAt = base + minutes * 60000;
      if (fireAt <= now + 1000) fireAt = now + minutes * 60000;
    } else if (sr.mode === 'daily') {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(sr.dailyTime || ''));
      if (!m) {
        this.emit('state', this.getState());
        return;
      }
      const hh = Math.min(23, Math.max(0, parseInt(m[1], 10)));
      const mm = Math.min(59, Math.max(0, parseInt(m[2], 10)));
      const d = new Date();
      d.setHours(hh, mm, 0, 0);
      if (d.getTime() <= now + 1000) d.setDate(d.getDate() + 1);
      fireAt = d.getTime();
    } else {
      this.emit('state', this.getState());
      return;
    }

    this.nextScheduledAt = fireAt;
    const warnSec = Math.max(0, Number(sr.warnSeconds) || 0);
    const delay = Math.max(0, fireAt - now);

    if (warnSec > 0 && warnSec * 1000 < delay) {
      this.scheduledWarnTimer = setTimeout(() => {
        this.scheduledWarnTimer = null;
        this._announceScheduledRestart(warnSec);
      }, delay - warnSec * 1000);
    }

    this.scheduledTimer = setTimeout(() => {
      this.scheduledTimer = null;
      this._fireScheduledRestart();
    }, delay);

    this.emit('state', this.getState());
  }

  _announceScheduledRestart(seconds) {
    if (!this.proc || this.state !== 'running') return;
    this._log('WARN', `定时重启：${seconds}s 后重启`);
    this.sendCommand(`say §e[BDS Guard] §f服务器将在 ${seconds} 秒后重启`);
  }

  _fireScheduledRestart() {
    if (this.scheduledInProgress) return;
    this.scheduledInProgress = true;
    this._log('WARN', '定时重启触发');
    // restart() will clear scheduled state and reschedule after next start
    this.restart().catch(() => {});
  }

  _waitExit(timeoutMs, forceKill) {
    return new Promise((resolve) => {
      if (!this.proc) return resolve();
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      const timer = setTimeout(() => {
        if (this.proc && forceKill) {
          this._log('WARN', '超时未退出，强制结束进程');
          try { this.proc.kill('SIGKILL'); } catch (_) {}
        }
        finish();
      }, timeoutMs);
      this.once('exit', () => { clearTimeout(timer); finish(); });
    });
  }
}

module.exports = { BdsManager };
