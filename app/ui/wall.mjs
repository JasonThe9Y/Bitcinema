// 海报墙：本机回环网页。列表来自 library.json，点海报就交给播放器（观感同 app/assets/mpv/）。
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readIndex } from '../library/index.mjs';

const HTML = fileURLToPath(new URL('./index.html', import.meta.url));

export function createWall({ dataDir, play, rebuild }) {
  const send = (res, code, body, type = 'application/json; charset=utf-8') => {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };

  return http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    try {
      if (u.pathname === '/') return send(res, 200, fs.readFileSync(HTML), 'text/html; charset=utf-8');
      if (u.pathname === '/api/library') return send(res, 200, readIndex(dataDir));
      if (u.pathname === '/api/rebuild') { await rebuid?.(); return send(res, 200, { ok: true }); }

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
