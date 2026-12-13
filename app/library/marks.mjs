// 收藏 / 已看 / 评分：本地小 JSON，键 = 影片键（网盘路径或分享 id）。
// 不上传、不同步；purge 时一起删。
import fs from 'node:fs';
import path from 'node:path';

export function createMarks(dir) {
  const file = path.join(dir, 'marks.json');
  const read = () => {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
  };
  const write = obj => {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(obj), { mode: 0o600 });
    fs.renameSync(tmp, file);
  };

  return {
    all: read,
    // patch: {fav:true} {watched:true} {rating:8}；传 null 表示取消
    set(key, patch = {}) {
      if (!key) throw new Error('缺少影片键');
      const all = read();
      const cur = { ...(all[key] || {}) };
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === undefined || v === false) delete cur[k];
        else if (k === 'rating') {
          const n = Math.round(Number(v));
          if (!Number.isFinite(n) || n < 1 || n > 10) throw new Error('评分要在 1–10 之间');
          cur.rating = n;
        } else if (k === 'fav' || k === 'watched') cur[k] = true;
      }
      if (Object.keys(cur).length) all[key] = cur; else delete all[key];
      write(all);
      return cur;
    },
    purge: () => fs.rmSync(file, { force: true }),
  };
}
