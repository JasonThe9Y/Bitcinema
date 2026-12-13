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
const withOpenList = async fn => {
  const cookie = await vault.get(KEYS.quark);
  const adminPassword = await vault.get(KEYS.admin).catch(async () => {
    throw new Error('还没有 OpenList 管理密码，先运行：node bin/rage4k.mjs login');
  });
  const ol = await openlist.start({ dataDir: path.join(DATA, 'openlist'), cookie, adminPassword });
  try { return await fn(client(ol)); } finally { ol.stop(); }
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
    const p = await player.pick();
    if (!p) throw new Error('未找到播放器：安装 mpv（brew install mpv / winget install mpv）');
    const url = await withOpenList(c => c.url(arg));
    const h = await p.play(url);
    console.log(`用 ${p.name} 播放中（pid ${h.pid ?? '-'}）`);
  },
  async purge() {
    for (const k of Object.values(KEYS)) await vault.del(k);
    store.purge(DATA);
    fs.rmSync(path.join(DATA, 'openlist'), { recursive: true, force: true });
    console.log('凭据与本地数据已清除。');
  },
};

const usage = () => console.log(`用法: rage4k <${Object.keys(commands).join('|')}> [file|path]`);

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
