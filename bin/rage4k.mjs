#!/usr/bin/env node
// 最短可跑入口：没有 UI 也能验证登录→导入→播放整条链。UI 起来后由它调同样的模块。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import vault, { KEYS } from '../app/auth/vault.mjs';
import { parseLinks } from '../app/import/parse.mjs';
import * as store from '../app/import/store.mjs';
import * as openlist from '../app/openlist/sidecar.mjs';
import { client } from '../app/openlist/rpc.mjs';
import * as player from '../app/player/adapter.mjs';

const DATA = process.env.RAGE4K_DATA || path.join(os.homedir(), 'Library', 'Application Support', 'rage-4k');
const [cmd, arg] = process.argv.slice(2);

const ask = async q => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const a = await rl.question(q);
  rl.close();
  return a.trim();
};

const commands = {
  // 用户在自己浏览器里完成登录，把 cookie 粘进来；应用不碰密码
  async login() {
    const cookie = await ask('粘贴你自己浏览器的夸克 cookie（输入不回显到日志）: ');
    if (!cookie) throw new Error('空值');
    await vault.set(KEYS.quark, cookie);
    console.log('已写入系统凭据管理器；应用数据目录内无明文副本。');
  },
  // 只处理用户主动粘贴的文本文件，不做任何抓取
  async import() {
    const items = parseLinks(fs.readFileSync(arg, 'utf8'));
    console.log(JSON.stringify(items, null, 2));
    if (items.length) console.log(`入库 ${store.add(DATA, items)} 条 → ${DATA}/imports.json`);
  },
  list() { console.table(store.list(DATA)); },
  async play() {  // play <网盘内路径，如 /quark/电影/x.mkv>
    const ol = await openlist.start({ dataDir: path.join(DATA, 'openlist'), cookie: await vault.get(KEYS.quark) });
    try {
      const p = await player.pick();
      if (!p) throw new Error('未找到播放器：安装 mpv（brew install mpv / winget install mpv）');
      const h = await p.play(await client(ol).url(arg));
      console.log(`用 ${p.name} 播放中（pid ${h.pid ?? '-'}）`);
    } finally { ol.stop(); }
  },
  async purge() {
    for (const k of Object.values(KEYS)) await vault.del(k);
    store.purge(DATA);
    fs.rmSync(path.join(DATA, 'openlist'), { recursive: true, force: true });
    console.log('凭据与本地数据已清除。');
  },
};

await (commands[cmd] || (() => console.log(`用法: rage4k <${Object.keys(commands).join('|')}> [file|path]`)))();
