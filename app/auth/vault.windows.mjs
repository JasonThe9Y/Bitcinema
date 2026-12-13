// Windows：DPAPI（CurrentUser）加密后落到 %APPDATA%\rage-4k\secret.bin。
// 明文经环境变量传给 powershell，不进 argv。
// shortcut: 用 DPAPI 而非 CredWrite——安全语义相同（仅本机当前用户可解），但不出现在
// 凭据管理器 UI；若需要可视化/可被用户手动清理，再换 CredWrite P/Invoke
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const bin = path.join(os.homedir(), 'AppData', 'Roaming', 'rage-4k', 'secret.bin');

const SEAL = `Add-Type -AssemblyName System.Security;
$d=[Text.Encoding]::UTF8.GetBytes($env:RAGE4K_SECRET);
[Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($d,$null,'CurrentUser'))`;

const UNSEAL = `Add-Type -AssemblyName System.Security;
$b=[Convert]::FromBase64String($env:RAGE4K_BLOB);
[Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect($b,$null,'CurrentUser'))`;

const shell = (script, env) =>
  run('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { env: { ...process.env, ...env } });

const load = () => (fs.existsSync(bin) ? JSON.parse(fs.readFileSync(bin, 'utf8')) : {});
const save = all => {
  fs.mkdirSync(path.dirname(bin), { recursive: true });
  fs.writeFileSync(bin, JSON.stringify(all), { mode: 0o600 });
};

export default {
  async get(key) {
    const blob = load()[key];
    if (!blob) throw new Error(`no credential: ${key}`);
    const { stdout } = await shell(UNSEAL, { RAGE4K_BLOB: blob }).catch(() => {
      throw new Error('DPAPI 解密失败（换了用户或换了机器）');
    });
    return stdout.trim();
  },
  async set(key, value) {
    const { stdout } = await shell(SEAL, { RAGE4K_SECRET: value });
    save({ ...load(), [key]: stdout.trim() });
  },
  async del(key) {
    const all = load();
    delete all[key];
    save(all);
  },
};
