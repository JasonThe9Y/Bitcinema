# RAGE-4K

本机网盘聚合播放器骨架。**数据全在本机**：cookie 只进系统凭据管理器，导入记录是本地一个 JSON 文件，
OpenList 只监听 `127.0.0.1`。零运行时依赖，只需 Node ≥ 20。

## 它不做什么

- 不内置、不托管、不分发任何影视资源、链接清单或第三方文档内容
- 不绕过平台鉴权、付费墙或分享限制（遇提取码/风控，停下让用户自己在官方页面处理）
- 不上传任何数据，不提供远程/多人共享功能
- 不抓取任何网页：只处理用户**主动粘贴**的文本

## 目录与模块

```
rage-4k/
├── bin/rage4k.mjs              # 最短可跑入口（login|import|list|play|purge）
├── app/
│   ├── auth/
│   │   ├── vault.mjs           # 凭据入口（按平台选实现，导出 KEYS）
│   │   ├── vault.macos.mjs     # Keychain：security add-generic-password
│   │   └── vault.windows.mjs   # DPAPI(CurrentUser) → %APPDATA%\rage-4k\secret.bin
│   ├── openlist/
│   │   ├── sidecar.mjs         # 拉起/健康检查/SIGTERM/清临时目录
│   │   └── rpc.mjs             # 只打 127.0.0.1 的 fs/list、fs/get
│   ├── import/
│   │   ├── parse.mjs           # 纯函数：粘贴文本 → 链接候选（去重、扒提取码）
│   │   └── store.mjs           # 单 JSON 文件 + 原子替换 + 0600
│   └── player/
│       ├── adapter.mjs         # pick()：按平台顺序挑第一个可用实现
│       ├── mpv.mjs             # macOS/Windows 共用，URL 走 IPC，不进 argv
│       └── iina.mjs            # macOS 可选（只有 argv 入口）
├── scripts/fetch-openlist.mjs  # 构建期下载官方 release 到 vendor/（二进制不入库）
└── test/                       # node:test，零依赖
```

| 模块 | 职责 | 关键约束 |
|---|---|---|
| `auth/vault` | cookie 的唯一持久化点 | 键名 `rage4k.quark.cookie`；应用数据目录内无明文副本 |
| `auth/*` | 用户在自己浏览器完成登录后，把 cookie 交进来 | 不代填密码、不模拟登录接口 |
| `openlist/sidecar` | 进程生命周期 | 随机端口 + 随机 token；cookie 明文只在 0700 临时目录，退出即删 |
| `openlist/rpc` | 列目录、取播放直链 | 仅回环；不解析分享页 |
| `import/parse` | 文本 → 链接候选 | 纯函数、无网络；提取码只在本行找，找不到留 null |
| `import/store` | 本地待办清单 | 不参与云同步；`purge` 全删 |
| `player/adapter` | 播放器抽象 | 加播放器 = 加一个文件 + 注册一行 |

## 播放器适配

| 平台 | 播放器 | 调用方式 | 结论 |
|---|---|---|---|
| macOS | **mpv** | `--input-ipc-server` 后用 IPC `loadfile` | ✅ 默认。URL 不进 argv，`ps` 看不到 token |
| macOS | IINA | `iina-cli --no-stdin <url>` | 可选。URL 必然进 argv，仅用户明确选择时用 |
| Windows | **mpv** | 同一份 `mpv.mjs`，只换 named pipe `\\.\pipe\` | ✅ 默认。`winget install mpv` |

选 mpv 的理由只有一个：**两端共用一份适配代码**，画质参数（`vo=gpu-next`、`--target-colorspace-hint`）在两端通用，
且 GPL 二进制由用户自装，你不承担再分发与编解码器专利风险。PotPlayer/VLC 作为兜底未实现——需要时按 `iina.mjs` 的样子加一个文件。

## 部署 / 首次运行

```bash
git clone <YOUR_REPO> rage-4k && cd rage-4k        # 仓库不含任何媒体资源与二进制
node scripts/fetch-openlist.mjs                    # 官方 release → vendor/openlist

# macOS
brew install mpv
node bin/rage4k.mjs login                          # 粘自己在浏览器里登录后的 cookie → 钥匙串
security find-generic-password -s rage4k -a "$USER:rage4k.quark.cookie"   # 确认在钥匙串，无明文文件

# Windows
winget install mpv
node bin/rage4k.mjs login                          # → DPAPI 加密落 %APPDATA%\rage-4k\secret.bin
cmdkey /list | findstr rage4k                      # 若改用 CredWrite 实现才有条目

# 导入（只读用户主动给的文本文件，不联网）
node bin/rage4k.mjs import links.txt               # 先打印解析结果，再入库
node bin/rage4k.mjs list

# 播放（路径是「你自己网盘」里的路径）
node bin/rage4k.mjs play /quark/movies/x.mkv
npm test
```

打包成 App 时（Tauri/Electron 任选，未包含）：把 `vendor/openlist` 作为 sidecar、`app/assets/mpv/` 作为播放器外观配置
（沿用现有 `mpv.conf` + `osc_tethys.lua` 即可），签名用 `codesign --deep` + `notarytool`；Windows 侧未签名会触发
SmartScreen，README 里写明「更多信息 → 仍要运行」。

## 卸载

```bash
node bin/rage4k.mjs purge     # 删凭据 + 导入列表 + OpenList 数据目录
```

## 已知边界（先看这里再提 issue）

1. **导入的分享链接不能直接当播放地址**。合法路径是：用户在自己网盘里完成转存 → 从「我的网盘」播放。
   导入列表是待办清单，不是绕过分享限制的通道。自动转存未实现，因为那正是各平台风控与条款的红线。
2. **OpenList 的 storage 配置会持有 cookie 的第二份副本**（它自己写在 data 目录里）。`purge` 会连目录一起删；
   如果你要求"cookie 只在钥匙串"，得改 OpenList 的配置注入方式，本骨架没做。
3. `vault.macos` 用 `security -w` 传值，明文在 argv 里存在毫秒级；要彻底消除需 SecItem 原生绑定。
4. Windows 用 DPAPI 而非 CredWrite：安全语义相同，但不出现在凭据管理器 UI 里。

## 免责

本项目只提供本地播放与本地整理能力。用户对自己导入内容的来源与合法性自负其责。
