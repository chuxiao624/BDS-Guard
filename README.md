# BDS Guard

轻量级 BDS 守护程序 · Node.js 后端 + Vue 3 前端 · 打包后单文件运行

功能特色

1. 崩溃自动重启 监听进程异常退出，自动拉起服务器。支持卡死检测与崩溃频率限制，防止无限重启。

2. 定时重启 支持按间隔或每天指定时间重启，可提前广播公告。

3. Web 控制台 Vue 3 + Naive UI 实现的浏览器面板，实时查看服务器日志，一键启动、停止、重启，支持明暗主题切换。

4. 远程执行命令 在 Web 面板或任意客户端直接向服务器控制台发送指令，无需远程桌面。

5. HTTP 接口 提供 REST API，可通过脚本、机器人或第三方工具远程控制服务器与查询状态。

## 目录结构

```
bds-guard/
├── server/                后端 (Node.js + Express + ws)
│   ├── index.js           入口：加载配置、启动 BDS 与 HTTP/WS 服务
│   ├── bds.js             BdsManager: 子进程管理 + 状态机
│   ├── server.js          Express + WebSocket + 鉴权
│   └── stats.js           CPU/内存采样（PowerShell 长连接）
├── frontend/              前端 (Vue 3 + Vite + TypeScript + Pinia + Naive UI)
│   ├── package.json
│   ├── vite.config.ts
│   └── src/
│       ├── main.ts, App.vue, AppRoot.vue
│       ├── router/        Vue Router
│       ├── stores/        Pinia 状态 (auth / theme / bds)
│       ├── api/           REST + WebSocket 客户端
│       ├── views/         LoginView, DashboardView
│       └── components/    各功能面板
├── scripts/build.js       打包脚本（vite build + pkg）
├── package.json           根 package.json（后端依赖 + 打包配置）
└── config.example.json
```

## 快速开始

### 安装依赖

```bash
npm install
npm --prefix frontend install
```

### 首次配置

直接 `npm start` 或 `node server/index.js`，首次运行会从 `config.example.json` 生成 `config.json` 并退出，编辑 `bdsPath` 等字段后再启动。

### 开发模式（前后端分离）

两个终端：

```bash
# 终端 1：启动后端 (http://127.0.0.1:8080)
npm run dev:server

# 终端 2：启动 Vite 开发服务器 (http://127.0.0.1:5173)
npm run dev:web
```

浏览器打开 `http://127.0.0.1:5173`，Vite 会把 `/api` 和 `/ws` 自动代理到后端。改前端代码热更新，改后端代码需要重启。

如果后端不在默认 `http://127.0.0.1:8080`，可以用环境变量覆盖 Vite 代理目标：

```bash
BDS_BACKEND=http://192.168.1.10:8080 npm run dev:web
```

### 生产模式（单进程）

```bash
npm run build:web   # 把 Vue 工程构建到 frontend/dist
npm start           # 后端启动后会把 frontend/dist 当作静态目录
```

浏览器打开 `http://127.0.0.1:8080`。

---

## 配置文件 `config.json`

| 字段 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `bdsPath` | string | — | `bedrock_server.exe` 的绝对路径 |
| `host` | string | `127.0.0.1` | HTTP 监听地址，公网访问填 `0.0.0.0`（务必设 `token` 或 `auth`） |
| `port` | number | `8080` | HTTP 端口 |
| `token` | string | `""` | Bearer token 鉴权，空字符串表示不鉴权 |
| `auth` | object | — | `{username, password}` 启用账号密码登录（Cookie 会话） |
| `autoRestart` | bool | `true` | 进程异常退出时自动重启 |
| `hangDetection` | bool | `false` | 长时间无 stdout 时强杀重启 |
| `hangTimeoutSec` | number | `300` | 卡死判定阈值（秒） |
| `restartDelayMs` | number | `3000` | 重启前的等待时间 |
| `scheduledRestart` | object | `{mode:"off"}` | 定时重启，`mode` ∈ `off`/`interval`/`daily`；`intervalMinutes`、`dailyTime`(HH:MM)、`warnSeconds` |
| `crashLimit` | object | `{count:5,windowMs:300000}` | 滚动窗口内崩溃次数达到上限就停止自动重启 |
| `logBufferLines` | number | `1000` | 内存日志环形缓冲条数 |
| `startGraceMs` | number | `3000` | 启动后多少毫秒还活着就视为 `running` |

`autoRestart` / `hangDetection` / `hangTimeoutSec` / `restartDelayMs` / `scheduledRestart` 这几项可以通过 Web UI 或 `PATCH /api/config` 在运行时修改，会写回 `config.json`。

---

## HTTP API

如果 `config.token` 非空或启用了 `config.auth`，所有 `/api/*` 请求需要带 `Authorization: Bearer <token>`（WebSocket 用 `?token=<token>`）或携带登录 Cookie。

### 公开端点（无需鉴权）

- `GET /api/auth-info` → `{ hasAuth, hasToken }`，前端用它决定是否显示登录页。
- `POST /api/login` → 账号密码登录，body `{ username, password }`，成功后设置 `bdsguard` Cookie。
- `POST /api/logout` → 清除会话 Cookie。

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
  "scheduledRestart": { "mode": "off" },
  "nextScheduledAt": null,
  "bdsPath": "C:/BDS/bedrock_server.exe",
  "config": { /* 公开配置，token / auth 字段被替换为 hasToken / hasAuth */ }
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

### `POST /api/start` / `POST /api/stop` / `POST /api/restart`

启动 / 优雅停止 / 重启。`stop` 最多等 10s，超时强杀。

### `PATCH /api/config`

更新可变配置，会持久化到 `config.json`。允许的字段：

```json
{
  "autoRestart": true,
  "hangDetection": false,
  "hangTimeoutSec": 300,
  "restartDelayMs": 3000,
  "scheduledRestart": {
    "mode": "interval",
    "intervalMinutes": 360,
    "dailyTime": "04:00",
    "warnSeconds": 30
  }
}
```

返回 `{ ok: true, config: { /* 更新后的公开配置 */ } }`。

---

## WebSocket

连接 `ws://<host>:<port>/ws`（鉴权时加 `?token=<token>` 或带会话 Cookie），server 推送消息：

| `type` | 载荷 | 时机 |
|---|---|---|
| `init` | `{ state, config, logs }` | 连上来的第一帧，含完整状态和历史日志 |
| `log` | `{ entry: {time, level, msg} }` | 每行日志 |
| `state` | `{ state: <state-object> }` | 进程状态变化 |
| `players` | `{ players: string[] }` | 玩家进出 |
| `crash` | `{ crash: {time, exitCode, signal} }` | 异常退出 |
| `stats` | `{ stats: {cpu, memory, cores} }` | 每 2s 一次，`cpu` 是百分比，`memory` 是字节 |

> ⚠️ 旧版 (`< Vue 重构`) WebSocket 挂在根路径 `/`，现已迁移到 `/ws`。外部脚本请同步更新。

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

实际执行顺序：

1. `npm --prefix frontend run build` → 输出 `frontend/dist/`
2. `node scripts/build.js` → 用 `pkg` 把 `server/` + `frontend/dist/` 一并打包

输出到 `dist/bds-manager.exe`（约 50–60MB）。把它和 `config.json` 放同目录，双击即可。`config.json` 路径以 exe 所在目录为准。

