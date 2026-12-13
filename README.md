# Bitcinema

**基于 OpenList 的网盘聚合 4K 影院。** 建立你自己的资源库：网盘里已经存好的片子、你收集到的分享链接，
都进同一面海报墙。点一下就用你自己的播放器直连播放 4K 原盘——不下载、不占硬盘、不用跳去别的页面转存。

![海报墙](docs/images/01-poster-wall.jpg)

## 以前 vs 现在

| | 流程 |
|---|---|
| **以前** | 资源散在各个分享帖 → 手动转存到网盘 → 打开聚合器 → 在文件夹里翻文件名 → 复制直链 → 贴进播放器 |
| **现在** | 把链接丢给 Bitcinema（或丢给你的 agent 让它配置）→ 自动认片名、配封面/评分/简介 → 海报墙点一下就播 |

差别就在中间那几步：**不用记文件名，不用复制直链，不用一个盘一个盘地翻。**

## 你的库长什么样

![影片详情](docs/images/02-movie-detail.jpg)

- **海报墙**：封面、豆瓣评分、年份、简介都在，一眼挑片。元数据源可换（豆瓣 / TMDB / 自己定制）
- **一键直连 4K 原盘**：播放器直接读网盘的字节流，边下边播，本地不留副本——原理和 OpenList 一致
- **自己收集的链接也能进库**：导入后先标成「未转存」，点一下就转存到你的网盘，转完即可播放
- **库是你自己的**：你存了几部、导了几条，墙上就是几部，不多不少

![导入分享链接](docs/images/03-import-links.jpg)

*「导入链接」：把夸克分享链接一行一条粘进来，导完自动出现在墙上（未转存的会带标记）。*

![切换网盘账号](docs/images/04-switch-account.jpg)

*右上角可以换网盘账号，挂载点 `/夸克` 不变，WebDAV 自动刷新。*

## 对网速有要求

4K 原盘码率常在 60–100 Mbps，**建议 100 Mbps 以上**，千兆更稳。网速不够时播放器会频繁缓冲，
这时要么换 1080p 的版本，要么等宽带升级——这不是软件能绕过去的。

## 前提：你得有链接，也得有网盘

- 推荐**夸克网盘**：转存快、直链稳、OpenList 驱动成熟
- 别人分享的网盘（哪怕是 80T）**你挂不上**——OpenList 只认你自己账号里的文件。
  所以唯一合法的路径是：找到分享链接 → 转存到自己账号 → 从「我的网盘」播
- 链接越多，你的库越大；Bitcinema 不生产资源，也不替你去哪找资源

## 现在到哪一步

| 能力 | 状态 |
|---|---|
| 列自己网盘的文件、用自己的播放器播 | ✅ 已实现 |
| 文件名 → 豆瓣匹配 → 海报墙（`library` + `wall`） | ✅ 已实现 |
| 点海报直连 4K 原盘播放 | ✅ 已实现 |
| 分享链接导入成清单 | ✅ 已实现 |
| 未转存条目显示在墙上 + 一键转存（`app/share/quark.mjs`） | ✅ 已实现 |
| 收藏 / 标记已看 / 我的评分（1–10，存本机 `marks.json`） | ✅ 已实现 |
| CloudSaver / 觅盘 一键搜索 | 🚧 开发中 |

❌ 不内置、不提供、不分发任何影视资源
❌ 不破解会员、不绕过网盘限速、不代填提取码

---

## 安装：把这段发给你的 AI agent

> 现在大多数人都是让 agent 装东西。把下面整段复制给你的 agent（Claude Code / Cursor / ChatGPT Agent / Codex 都行），
> 它会自己跑完，中间只需要你贴一次 cookie。

````text
你是我的安装助手，帮我在本机装好 Bitcinema（基于 OpenList 的本地网盘影院）。严格按顺序做，每步都验证：

1. 检查环境：Node.js ≥ 20（node -v）、播放器（macOS 要有 IINA，Windows 要有 mpv）。
   缺哪个就装：macOS 可用 brew install --cask iina / brew install node；Windows 用 winget install OpenJS.NodeJS mpv。
2. clone 代码：git clone https://github.com/JasonThe9Y/Bitcinema ~/Bitcinema（已存在就 git pull）。
3. 下载 OpenList 二进制：cd ~/Bitcinema && node scripts/fetch-openlist.mjs
   成功标志：最后一行打印 openlist → .../vendor/openlist，且该文件可执行。
4. 交出登录凭证：node bin/bitcinema.mjs login —— 这一步停下来等我贴自己的夸克 cookie。
   不要替我编造 cookie，不要把它写进任何文件、日志或聊天回复里。
5. 验证网盘：node bin/bitcinema.mjs ls /quark，能列出我的文件名和大小才算过。
6. 建库 + 起海报墙：node bin/bitcinema.mjs library，然后 node bin/bitcinema.mjs wall，
   成功后把 http://127.0.0.1:8124/ 给我打开。
7. 任何一步报错，先读仓库 README 里对应的「卡住了」；解决不了就停下来，把完整报错贴给我，
   不要自己猜着改代码，也不要删我已有的目录或网盘文件。
````

装完长这样：`http://127.0.0.1:8124/` 是一面海报墙，点海报直接弹你的播放器。

## 手动安装（约 15 分钟）

每一步都写了「成功长什么样」和「卡住了怎么办」。报错都以 `✖` 开头，跟着那句中文处理即可。

### 0. 先准备三样

| 需要 | 检查 | 没装怎么办 |
|---|---|---|
| Node.js 20 或更高 | `node -v`，看到 `v20` 以上 | 到 nodejs.org 下载安装包 |
| 播放器 | macOS：装了 IINA（应用文件夹里有）<br>Windows：`mpv --version` 能看到版本号 | macOS：[iina.io](https://iina.io) 下载<br>Windows：`winget install mpv` |
| OpenList | 不用管，第 2 步自动下 | — |

### 1. 拿到代码

```bash
git clone https://github.com/JasonThe9Y/Bitcinema
cd Bitcinema
```

不想装 `git`，也可以用 GitHub 网页上的「Download ZIP」，解压后进入那个文件夹。
**成功标志**：`ls`（Windows 用 `dir`）能看到 `README.md`。

### 2. 下载 OpenList（约 55MB，慢网要几分钟）

```bash
node scripts/fetch-openlist.mjs
```

**成功标志**：最后一行 `openlist → /.../vendor/openlist`。
**卡住了**：若打印「未找到匹配资源」和一串文件名，把那段贴进 issue——脚本没认出你的系统版本。

### 3. 交出登录凭证（最容易卡的一步）

先在浏览器里登录夸克网盘，用开发者工具（F12 → Network → 任意请求 → Request Headers）复制整条 `Cookie`。

```bash
node bin/bitcinema.mjs login
```

粘贴后回车。**成功标志**：打印「已写入系统凭据管理器」。

同一条命令还会随机生成 OpenList 的管理密码并存进同一个保管箱，你不需要记住它。
**绝对不要**把这个 cookie 贴到聊天、截图或 issue 里。它等于你的账号密码。

### 4. 看看你网盘里有什么

```bash
node bin/bitcinema.mjs ls /quark
```

**成功标志**：打印出文件名和大小。
**卡住了**：提示「网盘登录凭证无效或已过期」→ 回第 3 步重做；提示「空目录」→ cookie 对应的账号里确实没东西。

### 5. 导入你搜到的分享链接（可选）

把链接粘进一个文本文件，比如 `links.txt`，一行一条：

```bash
node bin/bitcinema.mjs import links.txt
```

**成功标志**：先打印解析出的链接，再打印「入库 N 条」。只认 `pan.quark.cn/s/` 开头的链接。

⚠️ 导入只是记账。要播放，请先在夸克网盘里把这些文件转存到自己账号下。

### 6. 建库 → 海报墙

```bash
node bin/bitcinema.mjs library   # 扫网盘：解析片名 + 豆瓣评分/简介/海报
node bin/bitcinema.mjs wall      # 打开 http://127.0.0.1:8124/
```

`library` 会把 `/quark` 下 ≥300MB 的视频扫一遍，从文件名取片名和年份，去豆瓣补评分、简介和海报，
写进应用数据目录的 `library.json` 和 `posters/`。几百部大约一两分钟。

`wall` 起一个只绑本机的网页，点海报就交给你自己装的播放器（macOS 默认 IINA，Windows 默认 mpv）。

**成功标志**：浏览器打开是海报墙，每张海报上有评分，点一下弹出你的播放器。
**卡住了**：墙上空 → 先跑 `library`；有片子没海报 → 大概率豆瓣限流，过一阵再跑一次；
`library` 报「require login」→ 回第 3 步重新贴 cookie。

### 7. 播放

```bash
node bin/bitcinema.mjs play /quark/movies/x.mkv
```

`/quark` 是网盘挂进来的固定位置，后面的路径换成第 4 步 `ls` 里看到的真实文件名。

### 用完清理

```bash
node bin/bitcinema.mjs purge
```

删掉凭证、导入清单、库与海报、OpenList 的数据目录。

---

# 以下给开发者

## 已知边界（先看这里再提 issue）

1. **导入的分享链接不能直接当播放地址**。合法路径是：点「转存」进自己网盘 → 从「我的网盘」播（`ls /quark` 看到的才是能播的）。
   转存走的是你本人账号的官方接口，容量、风控、条款都是你自己的；这里不绕过任何限制。
2. **OpenList 会持有 cookie 的第二份副本**（它写在自己的 data 目录里）。`purge` 连目录一起删；
   要做到"cookie 只在钥匙串"，得改 OpenList 的配置注入方式，本骨架没做。
3. `vault.macos` 用 `security -w` 传值，明文在 argv 里存在毫秒级；彻底消除需 SecItem 原生绑定。
4. Windows 用 DPAPI 而非 CredWrite：安全语义相同，但不出现在凭据管理器 UI 里。
5. 仓库零运行时依赖，只需 Node ≥ 20。测试用 `npm test`（`node:test`）。
6. **元数据来自豆瓣的公开接口，没有官方 API**：限流或改版时海报/评分会缺，`library` 可重跑补齐；
   片名解析错（生僻命名、合集、特典）只能靠改名或后续手写覆盖表，本骨架没有覆盖表。
7. **OpenList 是 AGPL-3.0**。仓库不含它的二进制（`vendor/` 被忽略，用户自己下载），因此不构成再分发；
   将来若把 openlist 打进安装包分发，整个程序的许可需与 AGPL 兼容。

## 目录与模块

```
Bitcinema/
├── bin/bitcinema.mjs           # 可跑入口（login|import|list|ls|play|library|wall|purge）
├── app/
│   ├── auth/                   # 凭据：Keychain / DPAPI，唯一持久化点
│   ├── openlist/               # sidecar 生命周期 + 回环 RPC
│   ├── import/                 # 粘贴文本解析 + 本地清单
│   ├── library/                # 文件名解析 + 豆瓣元数据 + 建库 + 收藏/评分
│   ├── share/                  # 夸克分享转存（唯一会写网盘的模块）
│   ├── ui/                     # 海报墙（回环网页）
│   └── player/                 # 适配层：iina（macOS 默认）、mpv
├── docs/images/                # README 截图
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
| `library/index` | 建库 | 只读本机 OpenList |
| `library/douban` | 评分/简介/海报 | 只读公开接口；海报带 Referer |
| `library/marks` | 收藏/已看/我的评分 | 本机 `marks.json`，0600；`purge` 一起删 |
| `share/quark` | 分享链接 → 转存到自己网盘 | 只在用户点「转存」时调用；dry 模式先算容量 |
| `ui/wall` | 海报墙 | 只绑 127.0.0.1；点海报走播放器适配层 |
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
