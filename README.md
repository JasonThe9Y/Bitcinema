# Bitcinema

把你的网盘变成一个能直接播 4K 的播放器。资源不在这里——这里只有播放和整理。

场景：你在自己网盘里存了一部电影，想用自己的播放器（IINA / mpv）看，但不想每次手动复制直链。
Bitcinema 把「登录 → 找到文件 → 交给播放器」变成几条命令。

**数据不出你的电脑**：登录凭证交给系统的密码保管箱，播放清单是本地一个文件，后台服务只对本机开放。

> 会用到四个词，先解释一句：
> - **cookie**：你登录网站后浏览器保存的一小段身份凭证。有它就能代表你访问网盘。
> - **OpenList**：把网盘变成文件列表的程序。这里只在你本机运行。
> - **播放器**：macOS 用你装的 IINA，Windows 用 mpv。仓库不改它们任何设置，参数你自己调。
> - **终端**：macOS 的「终端」App，或 Windows 的 PowerShell。输入命令的地方。

## 它能做什么，不能做什么

✅ 列出你自己网盘里的文件，用你自己的播放器打开
✅ 把你搜到的分享链接存成一份本地待办清单
❌ **不能直接播放分享链接**。要播，得你先在网盘里把它「转存」到自己账号下
❌ 不内置、不提供、不分发任何影视资源

如果你想要的是「点一下就播别人分享的电影」，这个工具帮不上你。

## 快速开始（约 15 分钟）

目前只有命令行用法，还没有图形安装包 [待补充：安装包]。已装好 Node 和播放器的人 5 分钟能完成。

每一步都写了「成功长什么样」和「卡住了怎么办」。报错都以 `✖` 开头，跟着那句中文处理即可。

### 0. 先准备三样

| 需要 | 检查 | 没装怎么办 |
|---|---|---|
| Node.js 20 或更高 | `node -v`，看到 `v20` 以上 | 到 nodejs.org 下载安装包 |
| 播放器 | macOS：装了 IINA（应用文件夹里有）<br>Windows：`mpv --version` 能看到版本号 | macOS：[iina.io](https://iina.io) 下载<br>Windows：`winget install mpv` |
| OpenList | 不用管，第 2 步自动下 | — |

`brew` 是 macOS 的软件安装工具，`winget` 是 Windows 的。命令提示找不到，说明它本身没装 [待补充：brew / winget 安装链接]。

### 1. 拿到代码

```bash
git clone https://github.com/JasonThe9Y/Bitcinema
cd Bitcinema
```

`git` 是代码下载工具。不想装，也可以用 GitHub 网页上的「Download ZIP」，解压后进入那个文件夹。

**成功标志**：`ls`（Windows 用 `dir`）能看到 `README.md`。

**注意**：仓库已公开，任何人可以直接 clone 或下 ZIP。

### 2. 下载 OpenList（约 55MB，慢网要几分钟）

```bash
node scripts/fetch-openlist.mjs
```

会打印下载进度百分比。

**成功标志**：最后一行 `openlist → /.../vendor/openlist`。

**卡住了**：若打印「未找到匹配资源」和一串文件名，把那段贴进 issue——脚本没认出你的系统版本。

### 3. 交出登录凭证（最容易卡的一步）

先在浏览器里登录夸克网盘，再取出 cookie [待补充：分步截图，Chrome 与 Edge 各一张。纯文字对这步不够]。

```bash
node bin/bitcinema.mjs login
```

粘贴后回车。

**成功标志**：打印「已写入系统凭据管理器」。

同一条命令还会随机生成 OpenList 的管理密码并存进同一个保管箱，你不需要记住它。

**验证**：macOS 运行 `security find-generic-password -s rage4k -a "$USER:rage4k.quark.cookie"`；
Windows 运行 `cmdkey /list | findstr rage4k`。看到条目就是存好了。

**绝对不要**把这个 cookie 贴到聊天、截图或 issue 里。它等于你的账号密码。

### 4. 看看你网盘里有什么

```bash
node bin/bitcinema.mjs ls /quark
```

**成功标志**：打印出文件名和大小。

**卡住了**：提示「网盘登录凭证无效或已过期」→ 回第 3 步重做；提示「空目录」→ 你的网盘根目录确实没东西，或 cookie 对应的账号不对。

想看导入的待办清单，用 `node bin/bitcinema.mjs list`。

### 5. 导入你搜到的分享链接

把链接粘进一个文本文件，比如 `links.txt`，一行一条：

```bash
node bin/bitcinema.mjs import links.txt
```

**成功标志**：先打印解析出的链接，再打印「入库 N 条」。

**卡住了**：提示「找不到文件」就检查文件名；解析出的条数比预期少，通常是格式不对——只认 `pan.quark.cn/s/` 开头的链接。

⚠️ 导入只是记账。要播放，请先在夸克网盘里把这些文件转存到自己账号下。

### 6. 建库 → 海报墙

```bash
node bin/bitcinema.mjs library   # 扫网盘：解析片名 + 豆瓣评分/简介/海报
node bin/bitcinema.mjs wall      # 打开 http://127.0.0.1:8124/
```

`library` 会把 `/quark` 下 ≥300MB 的视频扫一遍，从文件名取片名和年份，去豆瓣补评分、简介和海报，
写进应用数据目录的 `library.json` 和 `posters/`。几百部大约一两分钟。

`wall` 起一个只绑本机的网页，点海报就交给你自己装的播放器（macOS 默认 IINA，Windows 默认 mpv）。

**成功标志**：浏览器打开是海报墙，每张海报右下角有豆瓣评分，点一下弹出你的播放器。

**卡住了**：墙上空 → 先跑 `library`；有片子没海报 → 大概率豆瓣限流，过一阵点右上「刷新元数据」；
`library` 报「require login」→ 回第 3 步重新贴 cookie。

### 7. 播放

```bash
node bin/bitcinema.mjs play /quark/movies/x.mkv
```

`/quark` 是网盘挂进来的固定位置，后面的路径换成第 4 步 `ls` 里看到的真实文件名。

**成功标志**：播放器窗口弹出并开始播放。

**卡住了**：提示「未找到播放器」→ 回第 0 步装 IINA（macOS）或 mpv（Windows）；提示「还没有保存登录凭证」→ 回第 3 步。

### 用完清理

```bash
node bin/bitcinema.mjs purge
```

删掉凭证、导入清单和 OpenList 的数据目录。

---

# 以下给开发者

## 已知边界（先看这里再提 issue）

1. **导入的分享链接不能直接当播放地址**。合法路径是：用户自己转存 → 从「我的网盘」播（`ls /quark` 看到的才是能播的）。
   导入清单是待办，不是绕过分享限制的通道。自动转存未实现——那正是平台风控与条款的红线。
2. **OpenList 会持有 cookie 的第二份副本**（它写在自己的 data 目录里）。`purge` 连目录一起删；
   要做到"cookie 只在钥匙串"，得改 OpenList 的配置注入方式，本骨架没做。
3. `vault.macos` 用 `security -w` 传值，明文在 argv 里存在毫秒级；彻底消除需 SecItem 原生绑定。
4. Windows 用 DPAPI 而非 CredWrite：安全语义相同，但不出现在凭据管理器 UI 里。
5. 仓库零运行时依赖，只需 Node ≥ 20。测试用 `npm test`（`node:test`）。
6. **元数据来自豆瓣的公开接口，没有官方 API**：限流或改版时海报/评分会缺，`library` 可重跑补齐；
   片名解析错（生僻命名、合集、特典）只能靠改名或后续手写覆盖表，本骨架没有覆盖表。

## 目录与模块

```
Bitcinema/
├── bin/bitcinema.mjs              # 可跑入口（login|import|list|ls|play|purge）
├── app/
│   ├── auth/                   # 凭据：Keychain / DPAPI，唯一持久化点
│   ├── openlist/               # sidecar 生命周期 + 回环 RPC
│   ├── import/                 # 粘贴文本解析 + 本地清单
│   ├── library/                # 文件名解析 + 豆瓣元数据 + 建库
│   ├── ui/                     # 海报墙（回环网页）
│   └── player/                 # 适配层：iina（macOS 默认）、mpv
├── scripts/fetch-openlist.mjs  # 构建期下载官方 release 到 vendor/（不入库）
└── test/                       # node:test
```

| 模块 | 职责 | 关键约束 |
|---|---|---|
| `auth/vault` | cookie 唯一持久化点 | 键名 `rage4k.quark.cookie`；应用数据目录无明文副本 |
| `openlist/sidecar` | 进程生命周期 | 随机端口 + 随机 token；cookie 明文只在 0700 临时目录，退出即删 |
| `openlist/rpc` | 列目录、取直链 | 仅回环；不解析分享页 |
| `import/parse` | 文本 → 链接候选 | 纯函数、无网络；提取码只在本行找 |
| `import/store` | 本地清单 | 不参与云同步；`purge` 全删 |
| `library/parse` | 文件名 → 片名/年份/季集 | 纯函数、无网络；续集不误配 |
| `library/index` | 建库 | 只读本机 OpenList；失败不落缓存 |
| `library/douban` | 评分/简介/海报 | 只读公开接口；海报带 Referer |
| `ui/wall` | 海报墙 | 只绑 127.0.0.1；点海报走 IPC 播放 |
| `player/adapter` | 播放器抽象 | 加播放器 = 加一个文件 + 注册一行 |

## 播放器适配

| 平台 | 播放器 | 调用方式 | 说明 |
|---|---|---|---|
| macOS | **IINA** | `iina-cli --no-stdin <url>` | ✅ 默认。用你自己装的 IINA，画质/字幕/界面全在 IINA 里调 |
| macOS | mpv | `--input-ipc-server` 后用 IPC `loadfile` | 没装 IINA 时兜底。URL 不进 argv |
| Windows | **mpv** | 同一份 `mpv.mjs`，只换 named pipe `\\.\pipe\` | ✅ 默认 |

仓库**不带任何播放器配置**：没有 `mpv.conf`、没有 lua 脚本、不改 IINA 的任何设置。
你想加 `vo=gpu-next`、换 OSC、开倍速记忆，都在自己的播放器里设，升级本仓库不会覆盖你的设置。
PotPlayer/VLC 按 `iina.mjs` 的样子加一个文件即可。

## 打包（未实现）

把 `vendor/openlist` 作为 sidecar 随包分发，签名用 `codesign --deep` + `notarytool`。Windows 未签名会触发 SmartScreen。

## 免责

本项目只提供本地播放与本地整理能力。用户对自己导入内容的来源与合法性自负其责。
