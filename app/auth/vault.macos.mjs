// macOS：Keychain（security CLI）。
// shortcut: -w 会把明文短暂放进 argv（本机、毫秒级）；要彻底避免需改用 SecItem 原生绑定
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const SERVICE = 'rage4k';
const account = process.env.USER || 'local';
const args = key => ['-s', SERVICE, '-a', `${account}:${key}`];

export default {
  async get(key) {
    const { stdout } = await run('security', ['find-generic-password', ...args(key), '-w']).catch(() => {
      throw new Error('还没有保存登录凭证，先运行：node bin/rage4k.mjs login');
    });
    return stdout.trim();
  },
  async set(key, value) {
    await run('security', ['add-generic-password', '-U', ...args(key), '-w', value]);
  },
  async del(key) {
    await run('security', ['delete-generic-password', ...args(key)]).catch(() => {});
  },
};
