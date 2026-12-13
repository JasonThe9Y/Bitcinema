import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLinks } from '../app/import/parse.mjs';

test('混合文本里只取夸克分享链接，并带出提取码', () => {
  const text = [
    '1. 某某电影 4K https://pan.quark.cn/s/abcdef123456 提取码：a1b2',
    '2. 别的站点 https://example.com/s/deadbeef 不要去抓',
    '3. 短链 https://pan.quark.cn/s/x 太短不算',
    '4. 带参数 https://pan.quark.cn/s/zzz999?pwd=q1w2',
  ].join('\r\n');
  const got = parseLinks(text);
  assert.deepEqual(got.map(x => x.id), ['abcdef123456', 'zzz999']);
  assert.equal(got[0].pwd, 'a1b2');
  assert.equal(got[1].pwd, 'q1w2');
  assert.equal(got[1].url, 'https://pan.quark.cn/s/zzz999');
});

test('同一链接重复出现只留一条，提取码不跨行误配', () => {
  const text = 'https://pan.quark.cn/s/dupdupdup\n提取码：9z9z\nhttps://pan.quark.cn/s/dupdupdup';
  const got = parseLinks(text);
  assert.equal(got.length, 1);
  assert.equal(got[0].pwd, null);
});

test('空输入与非字符串不炸', () => {
  assert.deepEqual(parseLinks(''), []);
  assert.deepEqual(parseLinks(undefined), []);
  assert.deepEqual(parseLinks(null), []);
});
