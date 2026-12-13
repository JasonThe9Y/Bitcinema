// IINA（macOS 可选）：只有命令行入口，URL 必然进 argv。
// shortcut: 直链 token 会出现在 ps 里 → 仅当用户明确选择 IINA 时使用，默认走 mpv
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
