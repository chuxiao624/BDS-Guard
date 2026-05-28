'use strict';

const { spawn } = require('child_process');
const os = require('os');

const NUM_CPUS = os.cpus().length || 1;

// PowerShell loop: reads a PID per line on stdin, writes
// "<bytes>;<cpuTicks>" or "NULL" per line on stdout. One process for the
// whole manager lifetime so we avoid 200-500ms cold-start each poll.
const PS_SCRIPT =
  'while($line = [Console]::In.ReadLine()){' +
    '$p = Get-Process -Id ([int]$line) -EA SilentlyContinue;' +
    'if($p){[Console]::WriteLine($p.WorkingSet64.ToString()+";"+$p.TotalProcessorTime.Ticks)}' +
    'else{[Console]::WriteLine("NULL")}' +
  '}';

class StatsPoller {
  constructor() {
    this.ps = null;
    this.buf = '';
    this.pending = null;
    this.prev = null;
    this.lastSpawnFail = 0;
  }

  _ensure() {
    if (this.ps) return;
    if (Date.now() - this.lastSpawnFail < 5000) return; // backoff
    try {
      this.ps = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', PS_SCRIPT],
        { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
      );
      this.ps.stdout.on('data', (b) => this._onData(b));
      this.ps.stderr.on('data', () => {});
      this.ps.on('exit', () => {
        this.ps = null;
        if (this.pending) {
          this.pending.resolve(null);
          this.pending = null;
        }
      });
      this.ps.on('error', () => {
        this.ps = null;
        this.lastSpawnFail = Date.now();
      });
    } catch (_) {
      this.ps = null;
      this.lastSpawnFail = Date.now();
    }
  }

  _onData(b) {
    this.buf += b.toString('utf8');
    let idx;
    while ((idx = this.buf.indexOf('\n')) !== -1) {
      const line = this.buf.slice(0, idx).replace(/\r$/, '').trim();
      this.buf = this.buf.slice(idx + 1);
      if (this.pending) {
        const p = this.pending;
        this.pending = null;
        p.resolve(line);
      }
    }
  }

  poll(pid) {
    this._ensure();
    if (!this.ps || this.pending) return Promise.resolve(null);
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (this.pending) {
          this.pending = null;
          resolve(null);
        }
      }, 3000);
      this.pending = {
        resolve: (line) => {
          clearTimeout(timer);
          resolve(this._parse(line));
        },
      };
      try {
        this.ps.stdin.write(pid + '\n');
      } catch (_) {
        clearTimeout(timer);
        this.pending = null;
        resolve(null);
      }
    });
  }

  _parse(line) {
    if (!line || line === 'NULL') {
      this.prev = null;
      return null;
    }
    const sep = line.indexOf(';');
    if (sep < 0) return null;
    const memory = Number(line.slice(0, sep));
    const cpuTicks = Number(line.slice(sep + 1));
    if (!isFinite(memory) || !isFinite(cpuTicks)) return null;
    const now = Date.now();
    let cpu = 0;
    if (this.prev) {
      const dCpuMs = (cpuTicks - this.prev.cpuTicks) / 10000; // .NET ticks = 100ns
      const dRealMs = now - this.prev.time;
      if (dRealMs > 0) {
        cpu = (dCpuMs / dRealMs / NUM_CPUS) * 100;
        cpu = Math.max(0, Math.min(100, cpu));
      }
    }
    this.prev = { time: now, cpuTicks };
    return { cpu, memory };
  }

  reset() {
    this.prev = null;
  }

  dispose() {
    if (this.ps) {
      try { this.ps.stdin.end(); } catch (_) {}
      try { this.ps.kill(); } catch (_) {}
      this.ps = null;
    }
  }
}

module.exports = { StatsPoller, NUM_CPUS };
