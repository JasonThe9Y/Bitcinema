// 片名解析是整条索引链的地基：解析错 → 豆瓣匹配错 → 墙上张冠李戴。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseName, isVideo, sameTitle } from '../app/library/parse.mjs';

test('电影：片名取到年份之前，画质词全剔掉', () => {
  assert.deepEqual(parseName('[电影] 终结者2：审判日.1991.4K.REMUX.HEVC.国英双音.mkv'),
    { title: '终结者2 审判日', year: 1991, season: null, episode: null });
  assert.deepEqual(parseName('盗梦空间 Inception 2010 2160p HDR10 BluRay x265.mkv'),
    { title: '盗梦空间 Inception', year: 2010, season: null, episode: null });
});

test('剧集：认出季与集，年份仍在片名之后', () => {
  const r = parseName('Severance.S02E05.1080p.WEB-DL.mkv');
  assert.equal(r.season, 2);
  assert.equal(r.episode, 5);
  assert.equal(r.title, 'Severance');
});

test('没有年份也能出片名，且不吃掉普通数字', () => {
  assert.deepEqual(parseName('海上钢琴师.mkv'), { title: '海上钢琴师', year: null, season: null, episode: null });
  assert.equal(parseName('1917.2019.1080p.mkv').year, 2019);
});

test('只把视频后缀当片子', () => {
  assert.ok(isVideo('a.mkv') && isVideo('B.MP4') && isVideo('c.m2ts'));
  assert.ok(!isVideo('a.jpg') && !isVideo('a.srt'));
});

test('标题相近判定：续集不误配', () => {
  assert.ok(sameTitle('终结者2：审判日', '终结者2'));
  assert.ok(!sameTitle('教父', '教父3'));
});
