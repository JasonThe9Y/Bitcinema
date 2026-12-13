// 海报墙：本机回环网页。列表来自 library.json，点海报就交给播放器。
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readIndex } from '../library/index.mjs';
import { createMarks } from '../library/marks.mjs';

const HTML = fileURLToPath(new URL('./index.html', import.meta.url));

export function createWall({ dataDir, play, transfer, rebuild }) {
  const marks = createMarks(dataDir);
  const send = (res, code, body, type = 'application/json; charset=utf-8') => {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  const readBody = req => new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 1e6) reject(new Error('请求体太大')); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('请求体不是 JSON')); } });
    req.on('error', reject);
  });

  return http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    try {
      if (u.pathname === '/') return send(res, 200, fs.readFileSync(HTML), 'text/html; charset=utf-8');

      if (u.pathname === '/api/library') {
        const lib = readIndex(dataDir);
        const m = marks.all();
        // 我的标记和豆瓣评分分开命名，避免互相覆盖
        lib.items = lib.items.map(it => {
          const mine = m[it.key] || {};
          return { ...it, fav: !!mine.fav, watched: !!mine.watched, rating_mine: mine.rating ?? null };
        });
        return send(res, 200, lib);
      }

      if (u.pathname === '/api/mark' && req.method === 'POST') {
        const { key, ...patch } = await readBody(req);
        return send(res, 200, { ok: true, marks: marks.set(key, patch) });
      }

      if (u.pathname === '/api/save' && req.method === 'POST') {
        if (!transfer) return send(res, 400, { error: '还没有夸克 cookie，先运行 node bin/bitcinema.mjs login' });
        const { key } = await readBody(req);
        const it = readIndex(dataDir).items.find(x => x.key === key);
        if (!it || it.kind !== 'share') return send(res, 404, { error: '这条不在未转存清单里' });
        const r = await transfer(it.url, it.pwd, it.id);
        return send(res, 200, { ok: true, saved: r.title || it.title });
      }

      if (u.pathname === '/api/rebuild' && req.method === 'POST') { await rebuild?.(); return send(res, 200, { ok: true }); }

      const m = u.pathname.match(/^\/poster\/([\w-]+\.jpg)$/);
      if (m) {
        const f = path.join(dataDir, 'posters', m[1]);
        return fs.existsSync(f) ? send(res, 200, fs.readFileSync(f), 'image/jpeg') : send(res, 404, { error: '没有海报' });
      }

      if (u.pathname === '/play') {
        const p = u.searchParams.get('p');
        if (!p) return send(res, 400, { error: '缺少 p 参数' });
        await play(p);
        return send(res, 200, { ok: true });
      }
      send(res, 404, { error: 'not found' });
    } catch (e) {
      send(res, 500, { error: e.message });
    }
  });
}
