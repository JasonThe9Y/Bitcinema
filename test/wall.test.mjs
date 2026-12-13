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
    assert.match(await html.text(), /Bitcinema/);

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

test('收藏/评分落本机，未转存卡片走转存而不是播放', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'library.json'), JSON.stringify({
    count: 2,
    items: [
      { kind: 'disk', key: '/quark/a.mkv', path: '/quark/a.mkv', title: '盗梦空间' },
      { kind: 'share', key: 'share:bbb', url: 'https://pan.quark.cn/s/bbb', pwd: 'k9f2', title: '沙丘', saved: false },
    ],
  }));
  const saved = [];
  let rebuilt = 0;
  const srv = createWall({
    dataDir: dir, play: async () => {},
    transfer: async (url, pwd) => { saved.push([url, pwd]); return { title: '沙丘' }; },
    rebuild: async () => { rebuilt++; },
  });
  const base = await listen(srv);
  const post = (p, b) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  try {
    const l1 = await (await fetch(base + '/api/library')).json();
    assert.equal(l1.items[0].fav, false);
    assert.equal(l1.items[1].saved, false);

    assert.deepEqual((await (await post('/api/mark', { key: '/quark/a.mkv', fav: true, rating: 9 })).json()).marks,
      { fav: true, rating: 9 });
    const l2 = await (await fetch(base + '/api/library')).json();
    assert.equal(l2.items[0].fav, true);
    assert.equal(l2.items[0].rating_mine, 9, '我的评分不能覆盖豆瓣评分字段');

    assert.equal((await post('/api/save', { key: 'share:bbb' })).status, 200);
    assert.deepEqual(saved, [['https://pan.quark.cn/s/bbb', 'k9f2']], '转存要带上提取码');

    assert.equal((await post('/api/save', { key: '/quark/a.mkv' })).status, 404, '网盘里已有的片子不该再转存');
    assert.equal((await post('/api/rebuild', {})).status, 200);
    assert.equal(rebuilt, 1);
  } finally { srv.close(); }
});

test('没有 cookie 时转存给出可照做的提示', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'library.json'), JSON.stringify({
    count: 1, items: [{ kind: 'share', key: 'share:x', url: 'u', title: 't' }],
  }));
  const srv = createWall({ dataDir: dir, play: async () => {} });
  const base = await listen(srv);
  try {
    const r = await fetch(base + '/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"key":"share:x"}' });
    assert.equal(r.status, 400);
    assert.match((await r.json()).error, /bitcinema.mjs login/);
  } finally { srv.close(); }
});
