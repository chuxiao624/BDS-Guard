# BDS Guard

轻量级 BDS 守护程序 · 单文件运行 · 无需额外依赖 基于 Node.js 构建

功能特色

1. 崩溃自动重启 监听进程异常退出，自动拉起服务器。支持卡死检测与崩溃频率限制，防止无限重启。

2. Web 控制台 内置浏览器面板，实时查看服务器日志，一键启动、停止、重启，支持明暗主题切换。

3. 远程执行命令 在 Web 面板或任意客户端直接向服务器控制台发送指令，无需远程桌面。

4. HTTP 接口 提供 REST API，可通过脚本、机器人或第三方工具远程控制服务器与查询状态。

## 快速开始

```bash
npm install
npm start
```

首次运行会从 `config.example.json` 生成 `config.json` 并退出，编辑 `bdsPath` 后再启动。

浏览器打开 `http://127.0.0.1:8080`。

---

## 配置文件 `config.json`

| 字段 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `bdsPath` | string | — | `bedrock_server.exe` 的绝对路径 |
| `host` | string | `127.0.0.1` | HTTP 监听地址，公网访问填 `0.0.0.0`（务必设 `token`） |
| `port` | number | `8080` | HTTP 端口 |
| `token` | string | `""` | 鉴权 token，空字符串表示不鉴权 |
| `autoRestart` | bool | `true` | 进程异常退出时自动重启 |
| `hangDetection` | bool | `false` | 长时间无 stdout 时强杀重启 |
| `hangTimeoutSec` | number | `300` | 卡死判定阈值（秒） |
| `restartDelayMs` | number | `3000` | 重启前的等待时间 |
| `crashLimit` | object | `{count:5,windowMs:300000}` | 滚动窗口内崩溃次数达到上限就停止自动重启 |
| `logBufferLines` | number | `1000` | 内存日志环形缓冲条数 |
| `startGraceMs` | number | `3000` | 启动后多少毫秒还活着就视为 `running` |

`autoRestart` / `hangDetection` / `hangTimeoutSec` / `restartDelayMs` 这四个字段可以通过 Web UI 或 `PATCH /api/config` 在运行时修改，会写回 `config.json`。

---

## HTTP API

如果 `config.token` 非空，所有 `/api/*` 请求需要带 `Authorization: Bearer <token>`（WebSocket 用 `?token=<token>`）。

### `GET /api/state`

当前状态快照 + 公开配置。

```json
{
  "state": "running",
  "pid": 12345,
  "startTime": 1735900000000,
  "uptime": 3600000,
  "players": ["Steve", "Alex"],
  "crashCount24h": 1,
  "crashHistory": [{ "time": 1735800000000, "exitCode": 1, "signal": null }],
  "autoRestart": true,
  "hangDetection": false,
  "bdsPath": "C:/BDS/bedrock_server.exe",
  "config": { /* 完整配置，token 字段被替换为 hasToken: bool */ }
}
```

`state` 取值：`stopped` / `starting` / `running` / `stopping` / `restarting`。

### `GET /api/logs`

返回内存中保留的最近若干条日志，每条 `{time, level, msg}`，`level` 是 `INFO|WARN|OK|ERROR|CMD`。

### `POST /api/command`

向 BDS stdin 写入一行命令。

```json
{ "cmd": "say hello" }
```

返回 `{ "ok": true|false }`。`ok=false` 通常是 BDS 未运行或 stdin 已关闭。

### `POST /api/start`

启动 BDS。已在运行返回 `{ ok: false }`。

### `POST /api/stop`

向 BDS 发 `stop` 命令做优雅停止，最多等 10s，超时强杀。会清掉所有自动重启计划。

### `POST /api/restart`

等价于 stop 再 start，期间状态为 `restarting`。

### `PATCH /api/config`

更新可变配置，会持久化到 `config.json`。允许的字段：

```json
{
  "autoRestart": true,
  "hangDetection": false,
  "hangTimeoutSec": 300,
  "restartDelayMs": 3000
}
```

返回 `{ ok: true, config: { /* 更新后的公开配置 */ } }`。

---

## WebSocket

连接 `ws://<host>:<port>/`（鉴权时加 `?token=<token>`），server 推送消息：

| `type` | 载荷 | 时机 |
|---|---|---|
| `init` | `{ state, config, logs }` | 连上来的第一帧，含完整状态和历史日志 |
| `log` | `{ entry: {time, level, msg} }` | 每行日志 |
| `state` | `{ state: <state-object> }` | 进程状态变化 |
| `players` | `{ players: string[] }` | 玩家进出 |
| `crash` | `{ crash: {time, exitCode, signal} }` | 异常退出 |
| `stats` | `{ stats: {cpu, memory, cores} }` | 每 2s 一次，`cpu` 是百分比，`memory` 是字节 |

客户端不需要发任何消息——所有操作走 HTTP API。

---

## Manager 终端

manager 进程自己的 stdout 会把所有 BDS 日志按 `[HH:MM:SS] [LEVEL] message` 打印出来；同时 stdin 是接通的——直接在窗口里敲命令回车就会转发给 BDS。

跟双击 `bedrock_server.exe` 的体验基本一致，Web UI 只是远程时的额外入口。

---

## 打包 exe

```bash
npm run build
```

输出到 `dist/bds-manager.exe`（约 40–50MB）。把它和 `config.json` 放同目录，双击即可。`config.json` 路径以 exe 所在目录为准。

---
