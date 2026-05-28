#!/usr/bin/env node
'use strict';

if (process.pkg) process.noDeprecation = true;

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { BdsManager } = require('./bds');
const { startServer } = require('./server');

const isPkg = !!process.pkg;
const baseDir = isPkg ? path.dirname(process.execPath) : process.cwd();
const configPath = path.join(baseDir, 'config.json');
const examplePath = path.join(__dirname, '..', 'config.example.json');

function loadConfig() {
  if (!fs.existsSync(configPath)) {
    // First run: copy example so the user has something to edit
    try {
      const example = fs.readFileSync(examplePath, 'utf8');
      fs.writeFileSync(configPath, example);
      console.log(`[bds-manager] 已生成默认配置: ${configPath}`);
      console.log('[bds-manager] 请编辑 bdsPath 等字段后重新运行。');
      process.exit(0);
    } catch (e) {
      console.error('[bds-manager] 缺少 config.json，且无法生成默认配置:', e.message);
      process.exit(1);
    }
  }
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (e) {
    console.error('[bds-manager] 配置文件解析失败:', e.message);
    process.exit(1);
  }
}

async function main() {
  const config = loadConfig();
  const publicDir = path.join(__dirname, '..', 'frontend', 'dist');

  const bds = new BdsManager(config);

  // Mirror logs to our own stdout so the manager's console is useful too.
  bds.on('log', (entry) => {
    const ts = new Date(entry.time).toISOString().slice(11, 19);
    console.log(`[${ts}] [${entry.level}] ${entry.msg}`);
  });

  const { close } = await startServer({ bds, config, configPath, publicDir });
  console.log(`[bds-manager] Web UI: http://${config.host}:${config.port}`);
  if (config.host === '0.0.0.0' && !config.token) {
    console.log('[bds-manager] 警告: 监听 0.0.0.0 且未设置 token，建议在 config.json 中配置 token。');
  }

  // Auto-start the BDS on launch
  bds.start();

  if (process.stdin.isTTY) {
    const rl = readline.createInterface({ input: process.stdin, terminal: false });
    rl.on('line', (line) => {
      const cmd = line.trim();
      if (!cmd) return;
      if (bds.state === 'stopped') {
        console.log('[bds-manager] BDS 未运行，命令已丢弃');
        return;
      }
      if (!bds.sendCommand(cmd)) {
        console.log('[bds-manager] 命令发送失败（stdin 未就绪）');
      }
    });
  }

  const shutdown = async (sig) => {
    console.log(`\n[bds-manager] 收到 ${sig}，正在停止 BDS…`);
    try { await bds.stop(); } catch (_) {}
    try { close(); } catch (_) {}
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((e) => {
  console.error('[bds-manager] 致命错误:', e);
  process.exit(1);
});
