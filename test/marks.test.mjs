// 收藏/已看/评分只存在本机；未转存判定决定墙上有没有那张卡。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMarks } from '../app/library/marks.mjs';
import { sharePending } from '../app/library/index.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rage4k-marks-'));

test('收藏/已看可开可关，评分限 1–10', () => {
  const dir = tmp();
  const m = createMarks(dir);
  assert.deepEqual(m.set('/quark/a.mkv', { fav: true }), { fav: true });
  assert.deepEqual(m.set('/quark/a.mkv', { watched: true }), { fav: true, watched: true });
  assert.deepEqual(m.set('/quark/a.mkv', { rating: 8.4 }), { fav: true, watched: true, rating: 8 });
  assert.deepEqual(m.set('/quark/a.mkv', { fav: null }), { watched: true, rating: 8 });
  assert.throws(() => m.set('/quark/a.mkv', { rating: 11 }), /1–10/);
  assert.equal(fs.statSync(path.join(dir, 'marks.json')).mode & 0o777, 0o600, '标记文件只有本人可读');
  m.purge();
  assert.deepEqual(m.all(), {});
});

test('未转存：网盘里已有同名片子就不重复出卡', () => {
  const imports = [
    { id: 'aaa', url: 'https://pan.quark.cn/s/aaa', label: '盗梦空间 2010' },
    { id: 'bbb', url: 'https://pan.quark.cn/s/bbb', label: '沙丘 2021' },
    { id: 'ccc', url: 'https://pan.quark.cn/s/ccc', label: '已经转存过' , savedAt: 1 },
  ];
  const rows = sharePending({ diskTitles: ['盗梦空间'], imports });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].key, 'share:bbb');
  assert.equal(rows[0].saved, false);
  assert.equal(rows[0].pwd, null);
});

test('导入解析带出片名候选，未转存卡片才有字可显示', async () => {
  const { parseLinks } = await import('../app/import/parse.mjs');
  const r = parseLinks('沙丘2 4K https://pan.quark.cn/s/abc123456 提取码: k9f2');
  assert.equal(r[0].pwd, 'k9f2');
  assert.match(r[0].label, /沙丘2 4K/);
  assert.ok(!r[0].label.includes('pan.quark.cn'));
});
