// mpv：URL 只经 IPC 传，绝不进 argv（argv 会被 ps / 任务管理器看到）。
// 不带任何 --config-dir / 画质参数：用户自己装的 mpv 怎么配就怎么放。
import { spawn } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export const name = 'mpv';
const isWin = process.platform === 'win32';
const bin = () => process.env.RAGE4K_MPV || (isWin ? 'mpv.exe' : 'mpv');

export const buildArgs = (ipc, extraArgs = []) =>
  [`--input-ipc-server=${ipc}`, '--idle=yes', '--force-window=yes', ...extraArgs];

const endpoint = () => {
  const tag = randomBytes(4).toString('hex');
  return isWin ? `\\\\.\\pipe\\rage4k-${tag}` : path.join(os.tmpdir(), `rage4k-${tag}.sock`);
};

const connect = (ipc, tries = 40) =>
  new Promise((resolve, reject) => {
    const attempt = n => {
      const s = net.connect(ipc);
      s.once('connect', () => { s.removeAllListeners('error'); resolve(s); });
      s.once('error', e => { s.destroy(); n > 0 ? setTimeout(() => attempt(n - 1), 100) : reject(e); });
    };
    attempt(tries);
  });

export async function available() {
  return new Promise(res => {
    const p = spawn(bin(), ['--version'], { stdio: 'ignore' });
    p.once('error', () => res(false));
    p.once('exit', c => res(c === 0));
  });
}

export async function play(url, extraArgs = []) {
  const ipc = endpoint();
  const child = spawn(bin(), buildArgs(ipc, extraArgs),
    { stdio: 'ignore', detached: true });
  await new Promise((res, rej) => { child.once('error', rej); child.once('spawn', res); });
  child.unref();
  const sock = await connect(ipc);
  sock.write(JSON.stringify({ command: ['loadfile', url, 'replace'] }) + '\n');
  return { pid: child.pid, close: () => sock.destroy() };
}
