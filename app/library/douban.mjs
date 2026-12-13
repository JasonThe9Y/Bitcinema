// 豆瓣元数据：片名 → 豆瓣条目 → 评分/简介/海报。只读公开接口，失败就当没匹配上。
import fs from 'node:fs';
import path from 'node:path';
import { sameTitle } from './parse.mjs';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
const get = (url, referer) => fetch(url, { headers: { 'User-Agent': UA, Referer: referer } }).then(r => (r.ok ? r.json() : Promise.reject(new Error(`douban HTTP ${r.status}`))));

// 搜索建议：返回 id/title/year/img，比搜索页轻，也不容易被 403
export async function suggest(title, year) {
  const u = `https://movie.douban.com/j/subject_suggest?q=${encodeURIComponent(title)}`;
  const rows = await get(u, 'https://movie.douban.com/');
  const pick = rows.find(r => r.type === 'movie' && (!year || !r.year || Math.abs(Number(r.year) - year) <= 1) && sameTitle(r.title, title))
    || rows.find(r => r.type === 'movie' && sameTitle(r.title, title));
  return pick ? { id: pick.id, title: pick.title, year: Number(pick.year) || null, img: pick.img } : null;
}

// 详情：评分 + 简介（rexxar 接口，Referer 必须是 m.douban.com）
export const detail = id => get(`https://m.douban.com/rexxar/api/v2/movie/${id}`, 'https://m.douban.com/');

export async function poster(url, dest) {
  if (fs.existsSync(dest) && fs.statSync(dest).size > 1024) return dest;
  // 海报图必须带 movie.douban.com 的 Referer，否则 418
  const r = await fetch(url, { headers: { 'User-Agent': UA, Referer: 'https://movie.douban.com/' } });
  if (!r.ok) throw new Error(`poster HTTP ${r.status}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  return dest;
}
