// 播放器适配层：加播放器 = 加一个实现文件 + 注册一行，调用方不动。
import * as mpv from './mpv.mjs';
import * as iina from './iina.mjs';

// 顺序 = 优先级：mpv 能把 URL 走 IPC，IINA 只能走 argv
const registry = { darwin: [mpv, iina], win32: [mpv] };

export async function pick(platform = process.platform) {
  for (const impl of registry[platform] || []) if (await impl.available()) return impl;
  return null; // UI 据此降级为「复制直链 / 手动指定播放器路径」
}
