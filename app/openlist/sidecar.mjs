// 只负责 OpenList 进程的生命周期；不做公网暴露，不做分享页解析。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { login, ensureStorage } from './rpc.mjs';

const wait = ms => new Promise(r => setTimeout(r, ms));

export async function start({ bin = 'vendor/openlist', dataDir, cookie, adminPassword }) {
  if (!cookie) throw new Error('缺少 cookie：先走登录向导');
  if (!adminPassword) throw new Error('缺少 OpenList 管理密码：先走登录向导');

  // cookie 只经 API 交给 OpenList；这里的临时配置不含任何凭据，退出即删
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rage4k-'));
  fs.chmodSync(tmp, 0o700);
  const port = 20000 + Math.floor(Math.random() * 20000);
  const cfg = path.join(tmp, 'config.json');
  // 端口必须显式写进 scheme，否则 OpenList 会用它自己的默认端口，健康检查永远等不到
  fs.writeFileSync(cfg, JSON.stringify({
    force: false,
    jwt_secret: randomBytes(16).toString('hex'),
    scheme: { address: '127.0.0.1', http_port: port, https_port: -1 },
    log: { enable: false },
  }), { mode: 0o600 });

  // 管理密码只在首次启动时被采用；之后靠凭据管理器里那份复用
  const child = spawn(bin, ['server', '--data', dataDir, '--config', cfg], {
    stdio: 'ignore',
    env: { ...process.env, OPENLIST_ADMIN_PASSWORD: adminPassword },
  });

  const stop = () => {
    try { child.kill('SIGTERM'); } catch {}
    fs.rmSync(tmp, { recursive: true, force: true });
  };
  process.once('exit', stop);
  child.once('error', e => { stop(); throw e; });

  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    await wait(250);
    try {
      if ((await fetch(`${base}/api/public/settings`)).ok) {
        const token = await login(base, adminPassword);
        await ensureStorage(base, token, cookie);
        return { base, token, pid: child.pid, stop };
      }
    } catch (e) {
      if (i === 59) { stop(); throw e; }
    }
  }
  stop();
  throw new Error('OpenList 未能在 15s 内就绪');
}
