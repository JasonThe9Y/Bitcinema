// 本地导入列表：单个 JSON 文件 + 原子替换。没有第二份副本，不参与任何同步。
import fs from 'node:fs';
import path from 'node:path';

const file = dir => path.join(dir, 'imports.json');

function read(dir) {
  try { return JSON.parse(fs.readFileSync(file(dir), 'utf8')); } catch { return []; }
}

function write(dir, rows) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = file(dir) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(rows, null, 0), { mode: 0o600 });
  fs.renameSync(tmp, file(dir));
}

export function list(dir) { return read(dir); }

export function add(dir, items) {
  const rows = read(dir);
  const have = new Set(rows.map(r => r.id));
  for (const it of items) if (!have.has(it.id)) { rows.push({ ...it, addedAt: Date.now() }); have.add(it.id); }
  write(dir, rows);
  return rows.length;
}

export function remove(dir, id) {
  const rows = read(dir).filter(r => r.id !== id);
  write(dir, rows);
  return rows.length;
}

export function purge(dir) {
  fs.rmSync(file(dir), { force: true });
}

// 转存成功后打时间戳：墙上一眼能看出这条已经不是「未转存」
export function markSaved(dir, id) {
  const rows = read(dir);
  const hit = rows.find(r => r.id === id);
  if (!hit) return false;
  hit.savedAt = Date.now();
  write(dir, rows);
  return true;
}
