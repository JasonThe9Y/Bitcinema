// 海报墙只绑回环，而且点海报要真的把路径交给播放器（这里用假播放器验证链路）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createWall } from '../app/ui/wall.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rage4k-wall-'));
const listen = srv => new Promise(r => srv.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${srv.address().port}`)));

test('空库也能开页，点播把 path 交给播放器', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'library.json'), JSON.stringify({ built: '', count: 0, items: [] }));
  const played = [];
  const srv = createWall({ dataDir: dir, play: async p => played.push(p) });
  const base = await listen(srv);
  try {
    const html = await fetch(base + '/');
    assert.equal(html.status, 200);
    assert.match(await html.text(), /我的影院/);

    const lib = await (await fetch(base + '/api/library')).json();
    assert.equal(lib.count, 0);

    assert.equal((await fetch(base + '/play?p=' + encodeURIComponent('/quark/a.mkv'))).status, 200);
    assert.deepEqual(played, ['/quark/a.mkv']);

    assert.equal((await fetch(base + '/play')).status, 400);
    assert.equal((await fetch(base + '/poster/1.jpg')).status, 404);
  } finally { srv.close(); }
});

test('有海报时按文件返回 jpeg', async () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'posters'));
  fs.writeFileSync(path.join(dir, 'posters', '1292052.jpg'), Buffer.from([0xff, 0xd8, 0xff]));
  fs.writeFileSync(path.join(dir, 'library.json'), JSON.stringify({ count: 1, items: [{ title: 'x' }] }));
  const srv = createWall({ dataDir: dir, play: async () => {} });
  const base = await listen(srv);
  try {
    const r = await fetch(base + '/poster/1292052.jpg');
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'image/jpeg');
  } finally { srv.close(); }
});
