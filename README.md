# Bitcinema

本质上是给openlist做了个好看的前端并且加了一些新功能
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
- **一键直连 4K 原盘**
- **自己收集的链接也能进库**：导入后先标成「未转存」，点一下就转存到你的网盘，转完即可播放

![导入分享链接](docs/images/03-import-links.jpg)

*「导入链接」：把夸克分享链接一行一条粘进来，导完自动出现在墙上（未转存的会带标记）
如果你有几千个链接 我建议让你的本地agent帮你弄好 。*

![切换网盘账号](docs/images/04-switch-account.jpg)

*右上角可以换网盘账号，挂载点 `/夸克` 不变，WebDAV 自动刷新。*

## 对网速有要求

4K 原盘码率常在 60–100 Mbps，**建议 100 Mbps 以上**，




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

 不内置、不提供、不分发任何影视资源

---

## 安装：把这段发给你的 AI agent

>把下面整段复制给你的 agent（Claude Code / Cursor / ChatGPT Agent / Codex 都行），
> 它会自己跑完，中间只需要你贴一次 cookie，这一步如果不会可以让agent帮你弄 一般都是可以的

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

装完长这样：`http://127.0.0.1:8124/` 

cookie相关内容⬇️


先在浏览器里登录夸克网盘，用开发者工具（F12 → Network → 任意请求 → Request Headers）复制整条 `Cookie`。






## 免责

本项目只提供本地播放与本地整理能力。用户对自己导入内容的来源与合法性自负其责。
