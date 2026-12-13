// IINA（macOS 默认）：仓库不改它的任何设置，用户自己在 IINA 里调。
// shortcut: 直链 token 会出现在 argv 里（ps 可见）→ 只想避免这点时用 mpv
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { promisify } from 'node:util';

export const name = 'iina';
const CLI = '/Applications/IINA.app/Contents/MacOS/iina-cli';

export async function available() {
  return process.platform === 'darwin' && fs.existsSync(CLI);
}

export async function play(url, extraArgs = []) {
  const { stdout } = await promisify(execFile)(CLI, ['--no-stdin', ...extraArgs, url]);
  return { pid: null, stdout, close: () => {} };
}
