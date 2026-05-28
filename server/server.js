'use strict';

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { StatsPoller, NUM_CPUS } = require('./stats');

function publicConfig(c) {
  const { token, auth, ...rest } = c;
  return {
    ...rest,
    hasToken: !!token,
    hasAuth: !!(auth && auth.username && auth.password),
  };
}

function parseCookies(req) {
  const out = {};
  const h = req.headers.cookie;
  if (!h) return out;
  for (const part of h.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function startServer({ bds, config, configPath, publicDir }) {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const sessions = new Set();
  const SESSION_COOKIE = 'bdsguard';
  const SESSION_TTL_MS = 30 * 24 * 3600 * 1000;

  const hasAuth = () => !!(config.auth && config.auth.username && config.auth.password);
  const authRequired = () => !!config.token || hasAuth();

  function isAuthed(req) {
    const c = parseCookies(req);
    if (c[SESSION_COOKIE] && sessions.has(c[SESSION_COOKIE])) return true;
    if (!config.token) return false;
    const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (bearer && bearer === config.token) return true;
    const qi = req.url ? req.url.indexOf('?') : -1;
    if (qi >= 0) {
      try {
        const sp = new URLSearchParams(req.url.slice(qi + 1));
        if (sp.get('token') === config.token) return true;
      } catch (_) { /* ignore */ }
    }
    return false;
  }

  // ─── Public endpoints (no auth) ───────────────────────────────────────

  app.get('/api/auth-info', (req, res) => {
    res.json({ hasAuth: hasAuth(), hasToken: !!config.token });
  });

  app.post('/api/login', (req, res) => {
    if (!hasAuth()) return res.status(503).json({ error: 'auth_not_configured' });
    const { username, password } = req.body || {};
    if (
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      username !== config.auth.username ||
      password !== config.auth.password
    ) {
      return res.status(401).json({ error: 'invalid_credentials' });
    }
    const id = crypto.randomBytes(24).toString('hex');
    sessions.add(id);
    const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
    res.cookie(SESSION_COOKIE, id, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      maxAge: SESSION_TTL_MS,
    });
    res.json({ ok: true });
  });

  app.post('/api/logout', (req, res) => {
    const c = parseCookies(req);
    if (c[SESSION_COOKIE]) sessions.delete(c[SESSION_COOKIE]);
    res.clearCookie(SESSION_COOKIE);
    res.json({ ok: true });
  });

  // ─── Auth middleware for everything else under /api ───────────────────

  app.use('/api', (req, res, next) => {
    if (['/auth-info', '/login', '/logout'].includes(req.path)) return next();
    if (!authRequired()) return next();
    if (isAuthed(req)) return next();
    return res.status(401).json({ error: 'unauthorized' });
  });

  app.get('/api/state', (req, res) => {
    res.json({ ...bds.getState(), config: publicConfig(config) });
  });

  app.get('/api/logs', (req, res) => {
    res.json(bds.logBuffer);
  });

  app.post('/api/command', (req, res) => {
    const cmd = typeof req.body.cmd === 'string' ? req.body.cmd.trim() : '';
    if (!cmd) return res.status(400).json({ error: 'missing cmd' });
    const ok = bds.sendCommand(cmd);
    res.json({ ok });
  });

  app.post('/api/start', (req, res) => {
    const ok = bds.start();
    res.json({ ok });
  });

  app.post('/api/stop', async (req, res) => {
    await bds.stop();
    res.json({ ok: true });
  });

  app.post('/api/restart', async (req, res) => {
    bds.restart();
    res.json({ ok: true });
  });

  app.patch('/api/config', (req, res) => {
    const allowed = ['autoRestart', 'hangDetection', 'hangTimeoutSec', 'restartDelayMs'];
    const patch = {};
    for (const k of allowed) {
      if (k in req.body) patch[k] = req.body[k];
    }
    if ('scheduledRestart' in req.body) {
      const sr = req.body.scheduledRestart || {};
      const prev = config.scheduledRestart || {};
      const mode = sr.mode === 'interval' || sr.mode === 'daily' ? sr.mode : 'off';
      const normalized = { mode };

      const rawInterval = sr.intervalMinutes != null ? Number(sr.intervalMinutes) : prev.intervalMinutes;
      if (Number.isFinite(rawInterval) && rawInterval >= 1) {
        normalized.intervalMinutes = Math.floor(rawInterval);
      } else if (mode === 'interval') {
        return res.status(400).json({ error: 'intervalMinutes 必须 ≥ 1' });
      }

      const rawDaily = sr.dailyTime != null ? String(sr.dailyTime) : prev.dailyTime;
      if (rawDaily && /^\d{1,2}:\d{2}$/.test(rawDaily)) {
        const [h, m] = rawDaily.split(':').map(Number);
        if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
          normalized.dailyTime = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        } else if (mode === 'daily') {
          return res.status(400).json({ error: 'dailyTime 超出范围' });
        }
      } else if (mode === 'daily') {
        return res.status(400).json({ error: 'dailyTime 必须为 HH:MM' });
      }

      const rawWarn = sr.warnSeconds != null ? Number(sr.warnSeconds) : prev.warnSeconds;
      normalized.warnSeconds = Number.isFinite(rawWarn) && rawWarn >= 0 ? Math.floor(rawWarn) : 0;

      patch.scheduledRestart = normalized;
    }
    bds.updateConfig(patch);
    try {
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    } catch (e) {
      return res.status(500).json({ error: '配置保存失败: ' + e.message });
    }
    res.json({ ok: true, config: publicConfig(config) });
  });

  // Serve static UI
  app.use(express.static(publicDir));

  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(publicDir, 'index.html'), (err) => {
      if (err) next();
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const pathOnly = (req.url || '').split('?')[0];
    if (pathOnly !== '/ws') {
      socket.destroy();
      return;
    }
    if (!authRequired() || isAuthed(req)) {
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
      return;
    }
    socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
    socket.destroy();
  });

  wss.on('connection', (ws) => {
    const send = (obj) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(obj));
    };

    send({
      type: 'init',
      state: bds.getState(),
      config: publicConfig(config),
      logs: bds.logBuffer,
    });

    const onLog = (entry) => send({ type: 'log', entry });
    const onState = (state) => send({ type: 'state', state });
    const onCrash = (crash) => send({ type: 'crash', crash });
    const onPlayers = (players) => send({ type: 'players', players });
    const onStats = (stats) => send({ type: 'stats', stats });

    bds.on('log', onLog);
    bds.on('state', onState);
    bds.on('crash', onCrash);
    bds.on('players', onPlayers);
    bds.on('stats', onStats);

    ws.on('close', () => {
      bds.off('log', onLog);
      bds.off('state', onState);
      bds.off('crash', onCrash);
      bds.off('players', onPlayers);
      bds.off('stats', onStats);
    });
  });

  // CPU/memory poller (long-running PowerShell process)
  const poller = new StatsPoller();
  const statsTimer = setInterval(async () => {
    if (!bds.proc) { poller.reset(); return; }
    const s = await poller.poll(bds.proc.pid);
    if (s) bds.emit('stats', { cpu: s.cpu, memory: s.memory, cores: NUM_CPUS });
  }, 2000);

  return new Promise((resolve, reject) => {
    server.listen(config.port, config.host, () => {
      resolve({
        server, wss,
        close: () => {
          clearInterval(statsTimer);
          poller.dispose();
          server.close();
          wss.close();
        },
      });
    });
    server.on('error', reject);
  });
}

module.exports = { startServer };
