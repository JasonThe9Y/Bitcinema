// 只负责 OpenList 进程的生命周期；不做公网暴露，不做分享页解析。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

const wait = ms => new Promise(r => setTimeout(r, ms));

export async function start({ bin = 'vendor/openlist', dataDir, cookie }) {
  if (!cookie) throw new Error('缺少 cookie：先走登录向导');

  // cookie 明文只出现在这个 0700 私有目录，退出即删；dataDir 只放索引，不放凭据
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rage4k-'));
  fs.chmodSync(tmp, 0o700);
  const port = 20000 + Math.floor(Math.random() * 20000);
  const cfg = path.join(tmp, 'config.json');
  // shortcut: 字段与 Quark 驱动名以 OpenList 官方文档为准，首次运行需校准；
  // OpenList 可能把 storage addition 写回自己的库，--purge 要连 dataDir 一起删
  fs.writeFileSync(cfg, JSON.stringify({
    force: false,
    jwt_secret: randomBytes(16).toString('hex'),
    storages: [{
      mount_path: '/quark', driver: 'Quark', order: 0, cache_expiration: 30, status: 'work',
      remark: '本机', addition: JSON.stringify({ cookie }),
    }],
  }), { mode: 0o600 });

  const child = spawn(bin, ['server', '--data', dataDir, '--config', cfg],
    { stdio: 'ignore', env: { ...process.env, TZ: process.env.TZ || 'Asia/Shanghai' } });
  const token = randomBytes(16).toString('hex');

  const stop = () => {
    try { child.kill('SIGTERM'); } catch {}
    fs.rmSync(tmp, { recursive: true, force: true });
  };
  process.once('exit', stop);

  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    await wait(250);
    try {
      if ((await fetch(`${base}/api/public/settings`)).ok) return { port, token, base, pid: child.pid, stop };
    } catch {}
  }
  stop();
  throw new Error('OpenList 未能在 15s 内就绪');
}
