#!/usr/bin/env node
// 最短可跑入口：没有 UI 也能验证登录→导入→浏览→播放整条链。UI 起来后由它调同样的模块。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { randomBytes } from 'node:crypto';
import vault, { KEYS } from '../app/auth/vault.mjs';
import { parseLinks } from '../app/import/parse.mjs';
import * as store from '../app/import/store.mjs';
import * as openlist from '../app/openlist/sidecar.mjs';
import { client } from '../app/openlist/rpc.mjs';
import * as player from '../app/player/adapter.mjs';
import { buildIndex } from '../app/library/index.mjs';
import { createWall } from '../app/ui/wall.mjs';
import { createQuark } from '../app/share/quark.mjs';

const DATA = process.env.RAGE4K_DATA
  || (process.platform === 'win32'
    ? path.join(process.env.APPDATA || os.homedir(), 'rage-4k')
    : path.join(os.homedir(), 'Library', 'Application Support', 'rage-4k'));
const [cmd, arg] = process.argv.slice(2);

const ask = async q => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const a = await rl.question(q);
  rl.close();
  return a.trim();
};

// 拉起 OpenList：cookie 与管理密码都从凭据管理器取，缺了就提示先去 login
const startOpenList = async () => {
  const cookie = await vault.get(KEYS.quark);
  const adminPassword = await vault.get(KEYS.admin).catch(async () => {
    throw new Error('还没有 OpenList 管理密码，先运行：node bin/rage4k.mjs login');
  });
  return openlist.start({ dataDir: path.join(DATA, 'openlist'), cookie, adminPassword });
};

const withOpenList = async fn => {
  const ol = await startOpenList();
  try { return await fn(client(ol)); } finally { ol.stop(); }
};

const playPath = async (c, p) => {
  const pl = await player.pick();
  if (!pl) throw new Error('未找到播放器：安装 mpv（brew install mpv / winget install mpv）');
  const url = await c.url(p);
  return pl.play(url);
};

const commands = {
  // 用户在自己浏览器里完成登录，把 cookie 粘进来；应用不碰密码
  async login() {
    const cookie = await ask('粘贴你自己浏览器的夸克 cookie（输入不回显到日志）: ');
    if (!cookie) throw new Error('没有收到内容，已取消（凭证未改动）');
    await vault.set(KEYS.quark, cookie);
    // OpenList 的 admin 密码由本机随机生成，用户不需要知道，只用来和后台说话
    if (!(await vault.get(KEYS.admin).catch(() => null))) {
      await vault.set(KEYS.admin, randomBytes(18).toString('hex'));
    }
    console.log('已写入系统凭据管理器；应用数据目录内无明文副本。');
  },
  // 只处理用户主动粘贴的文本文件，不做任何抓取
  async import() {
    if (!arg) throw new Error('用法：node bin/rage4k.mjs import 你的文件.txt');
    if (!fs.existsSync(arg)) throw new Error(`找不到文件「${arg}」，检查文件名和当前目录`);
    const items = parseLinks(fs.readFileSync(arg, 'utf8'));
    console.log(JSON.stringify(items, null, 2));
    if (items.length) console.log(`入库 ${store.add(DATA, items)} 条 → ${DATA}/imports.json`);
  },
  list() { console.table(store.list(DATA)); },
  // 看自己网盘里有什么：ls [目录]
  async ls() {
    const rows = await withOpenList(c => c.list(arg || '/quark'));
    if (!rows.length) return console.log('（空目录，或者网盘还没就绪）');
    console.table(rows.map(r => ({ 名称: r.name, 大小: r.size, 目录: r.is_dir ? '是' : '' })));
  },
  async play() {  // play <网盘内路径，如 /quark/电影/x.mkv>
    if (!arg) throw new Error('用法：node bin/rage4k.mjs play /quark/你的文件.mkv（先 ls 看路径）');
    await withOpenList(c => playPath(c, arg));
    console.log('已交给播放器，窗口应该开了。');
  },
  // 扫网盘建库：解析片名 + 豆瓣评分/简介/海报；导入的链接也进墙（标成未转存）
  async library() {
    const root = process.env.RAGE4K_ROOT || '/quark';
    const lib = await withOpenList(c => buildIndex({
      list: c.list, dataDir: DATA, root, imports: store.list(DATA), log: console.log,
    }));
    console.log(`库里 ${lib.count} 部（未转存 ${lib.pending || 0} 条）→ ${DATA}/library.json`);
  },
  // 海报墙：起本机网页，点海报即播 / 未转存的点一下就转存
  async wall() {
    const ol = await startOpenList();
    const c = client(ol);
    const root = process.env.RAGE4K_ROOT || '/quark';
    const port = Number(process.env.RAGE4K_PORT || 8124);
    const rebuild = () => buildIndex({ list: c.list, dataDir: DATA, root, imports: store.list(DATA), log: console.log });
    // 转存：cookie 现取现用，只经 API 交给夸克，不落盘
    const transfer = async (url, pwd, id) => {
      const cookie = await vault.get(KEYS.quark);
      const r = await createQuark({ cookie }).transfer(url, pwd || '');
      if (id) store.markSaved(DATA, id);
      return r;
    };
    const srv = createWall({ dataDir: DATA, play: p => playPath(c, p), transfer, rebuild });
    srv.listen(port, '127.0.0.1', () => console.log(`海报墙：http://127.0.0.1:${port}/  （Ctrl+C 退出）`));
    srv.on('close', () => ol.stop());
    // 前台常驻，退出时收掉 sidecar
    await new Promise(r => process.once('SIGINT', r).once('SIGTERM', r));
    srv.close(); ol.stop();
  },
  async purge() {
    for (const k of Object.values(KEYS)) await vault.del(k);
    store.purge(DATA);
    fs.rmSync(path.join(DATA, 'openlist'), { recursive: true, force: true });
    for (const f of ['library.json', 'meta_cache.json', 'marks.json']) fs.rmSync(path.join(DATA, f), { force: true });
    fs.rmSync(path.join(DATA, 'posters'), { recursive: true, force: true });
    console.log('凭据与本地数据已清除。');
  },
};

const usage = () => console.log(`用法: bitcinema <${Object.keys(commands).join('|')}> [file|path]`);

// 面向普通用户：只输出一句能照做的中文，不打堆栈
try {
  await (commands[cmd] || usage)();
} catch (e) {
  // OpenList 的英文报错对普通用户没意义，能认出来的换成下一步该做什么
  const hints = [
    [/require login|cookie/i, '网盘登录凭证无效或已过期，重新运行：node bin/rage4k.mjs login'],
    [/connect|ECONNREFUSED|fetch failed/i, 'OpenList 没起来：确认 vendor/openlist 存在（第 2 步），或稍后重试'],
  ];
  const hint = hints.find(([re]) => re.test(e.message))?.[1];
  console.error(`✖ ${hint || e.message}`);
  process.exit(1);
}
