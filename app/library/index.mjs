// 扫自己的网盘 → 解析片名 → 豆瓣补评分/简介/海报 → library.json
// 只读 OpenList 的目录列表，不碰分享页，也不需要额外账号。
import fs from 'node:fs';
import path from 'node:path';
import { parseName, isVideo, sameTitle } from './parse.mjs';
import * as douban from './douban.mjs';

const MIN_SIZE = 300 * 1024 * 1024;   // 小于 300MB 多半是预告片/样片，不进墙
const DEPTH = 4;

async function walk(list, dir, depth, out) {
  const rows = await list(dir).catch(() => []);
  for (const r of rows) {
    const p = `${dir.replace(/\/$/, '')}/${r.name}`;
    if (r.is_dir) { if (depth < DEPTH) await walk(list, p, depth + 1, out); continue; }
    if (!isVideo(r.name) || (r.size || 0) < MIN_SIZE) continue;
    const fromFile = parseName(r.name);
    const fromDir = parseName(path.posix.basename(dir));
    // 文件名常常是 CD1.mkv / 01.mkv，片名在父目录里
    const use = fromFile.title.length >= 2 && fromFile.year ? fromFile
      : fromDir.title.length >= 2 ? { ...fromDir, season: fromFile.season ?? fromDir.season, episode: fromFile.episode ?? fromDir.episode }
        : fromFile;
    out.push({ kind: 'disk', key: p, path: p, title: use.title, year: use.year, season: use.season, episode: use.episode, size: r.size || 0 });
  }
}

async function meta(item, cache, postersDir) {
  const key = `${item.title}|${item.year || ''}`;
  if (key in cache) return cache[key];
  let m = null;
  try {
    const s = await douban.suggest(item.title, item.year);
    if (s) {
      const d = await douban.detail(s.id).catch(() => null);
      const pic = d?.pic?.large || s.img;
      if (pic) await douban.poster(pic, path.join(postersDir, `${s.id}.jpg`)).catch(() => {});
      m = {
        id: s.id, title: s.title, year: s.year,
        rating: d?.rating?.value ?? null,
        intro: (d?.intro || '').slice(0, 300),
        poster: `/poster/${s.id}.jpg`,
      };
    }
  } catch { /* 豆瓣限流/无网络：这条先没有海报，下次跑会重试 */ }
  cache[key] = m;   // 失败也缓存 null，避免一次索引把几百条全打一遍
  return m;
}

export async function buildIndex({ list, dataDir, root = '/quark', imports = [], log = () => {} }) {
  fs.mkdirSync(path.join(dataDir, 'posters'), { recursive: true });
  const cacheFile = path.join(dataDir, 'meta_cache.json');
  const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {};

  log(`扫 ${root} …`);
  const rows = [];
  await walk(list, root, 0, rows);
  log(`找到 ${rows.length} 个片子，开始补元数据`);

  const postersDir = path.join(dataDir, 'posters');
  for (const [i, it] of rows.entries()) {
    Object.assign(it, await meta(it, cache, postersDir) || {});
    if (i % 20 === 0) { fs.writeFileSync(cacheFile, JSON.stringify(cache)); log(`${i}/${rows.length}`); }
  }

  // 同一部剧的多集只留一条，避免墙上刷屏
  const seen = new Set();
  const items = rows.filter(it => {
    const k = it.id || `${it.title}|${it.year}`;
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });

  // 导入的分享链接也进墙：网盘里已经有同名片子 → 视为已转存，不再重复出卡片
  const diskTitles = items.map(i => i.title).filter(Boolean);
  const pendingRows = sharePending({ diskTitles, imports });
  for (const row of pendingRows) {
    const m = await meta({ title: row.title, year: row.year }, cache, postersDir);
    items.push({
      ...row,
      title: m?.title || row.title, year: m?.year || row.year || null,
      id: m?.id, rating: m?.rating ?? null, intro: m?.intro || '', poster: m?.poster,
    });
  }
  if (imports.length) log(`未转存 ${pendingRows.length} 条（共导入 ${imports.length} 条）`);

  fs.writeFileSync(cacheFile, JSON.stringify(cache));
  const lib = { built: new Date().toISOString().slice(0, 16).replace('T', ' '), count: items.length, pending: pendingRows.length, items };
  fs.writeFileSync(path.join(dataDir, 'library.json'), JSON.stringify(lib));
  log(`写入 ${path.join(dataDir, 'library.json')}：${items.length} 条`);
  return lib;
}

// 纯函数：哪些导入项还没进网盘。已转存（打过时间戳，或网盘里有同名片子）的不再出卡片。
export function sharePending({ diskTitles = [], imports = [] }) {
  const out = [];
  for (const imp of imports) {
    const label = imp.label || imp.id;
    if (!label || imp.savedAt) continue;
    if (diskTitles.some(t => sameTitle(t, label))) continue;
    // 导入行的文字往往带年份/画质，先用同一套解析器洗一遍再拿去搜豆瓣
    const p = parseName(label);
    out.push({
      kind: 'share', key: 'share:' + imp.id, url: imp.url, pwd: imp.pwd || null,
      title: p.title || label, year: p.year, saved: false,
    });
  }
  return out;
}

export const readIndex = dataDir => {
  const f = path.join(dataDir, 'library.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { built: '', count: 0, items: [] };
};
