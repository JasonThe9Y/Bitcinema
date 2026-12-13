// 转存是唯一会动用户网盘的写操作：URL、参数、任务轮询都要看住。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQuark, QuarkError, shareId } from '../app/share/quark.mjs';

const ok = data => ({ code: 0, message: 'ok', data });
const fakeFetch = (log, overrides = {}) => async (url, opt = {}) => {
  const path = url.replace('https://drive-pc.quark.cn/1/clouddrive/', '');
  log.push({ path, body: opt.body ? JSON.parse(opt.body) : null, cookie: opt.headers?.Cookie });
  const table = {
    'share/sharepage/token?pr=ucpro&fr=pc&uc_param_str=': ok({ stoken: 'ST', title: '肖申克的救赎' }),
    'share/sharepage/save?pr=ucpro&fr=pc&uc_param_str=': ok({ task_id: 'T1' }),
    'file': ok({ fid: 'DIR1' }),
    'member?pr=ucpro&fr=pc&uc_param_str=': ok({ total_capacity: 1e12, use_capacity: 0 }),
    ...overrides,
  };
  const key = Object.keys(table).find(k => path.startsWith(k) && (k === 'file' ? path === 'file' : true));
  const data = key
    ? table[key]
    : path.startsWith('share/sharepage/detail')
      ? ok({ list: [{ fid: 'F1', share_fid_token: 'FT1', file_name: '肖申克的救赎.1994.mkv', dir: false, size: 3e9 }] })
      : path.startsWith('file/sort') ? ok({ list: [] })
        : path.startsWith('task?') ? ok({ status: 2 })
          : { code: 404, message: 'unexpected ' + path };
  return { ok: true, status: 200, json: async () => data };
};

test('分享链接里取出 pwd_id', () => {
  assert.equal(shareId('https://pan.quark.cn/s/abc123XYZ'), 'abc123XYZ');
  assert.throws(() => shareId('https://example.com/x'), QuarkError);
});

test('整包转存：建目标目录 → 提交 → 等任务成功', async () => {
  const log = [];
  const q = createQuark({ cookie: 'CK', fetchImpl: fakeFetch(log) });
  const r = await q.transfer('https://pan.quark.cn/s/abc123', '');
  assert.deepEqual(r.names, ['肖申克的救赎.1994.mkv']);
  assert.equal(r.title, '肖申克的救赎');

  const save = log.find(x => x.path.startsWith('share/sharepage/save'));
  assert.deepEqual(save.body.fid_list, ['F1']);
  assert.deepEqual(save.body.fid_token_list, ['FT1']);
  assert.equal(save.body.to_pdir_fid, 'DIR1');
  assert.equal(save.body.scene, 'link');
  assert.ok(log.every(x => x.cookie === 'CK'), '每次调用都要带 cookie');
  assert.ok(log.some(x => x.path.startsWith('task?')), '必须等任务完成再返回');
});

test('dry 模式只算大小，不落盘', async () => {
  const log = [];
  const q = createQuark({ cookie: 'CK', fetchImpl: fakeFetch(log) });
  const r = await q.transfer('https://pan.quark.cn/s/abc123', '', { dry: true });
  assert.equal(r.dry, true);
  assert.equal(r.size, 3e9);
  assert.ok(!log.some(x => x.path.startsWith('share/sharepage/save')), 'dry 不能提交转存');
});

test('容量不够时拒绝，且不提交任务', async () => {
  const log = [];
  const q = createQuark({ cookie: 'CK', fetchImpl: fakeFetch(log, {
    'member?pr=ucpro&fr=pc&uc_param_str=': ok({ total_capacity: 1e9, use_capacity: 9e8 }),
  }) });
  await assert.rejects(() => q.transfer('https://pan.quark.cn/s/abc123'), /容量不够/);
  assert.ok(!log.some(x => x.path.startsWith('share/sharepage/save')));
});

test('夸克返回非 0 时抛错，不静默', async () => {
  const q = createQuark({ cookie: 'CK', fetchImpl: fakeFetch([], {
    'share/sharepage/token?pr=ucpro&fr=pc&uc_param_str=': { code: 41008, message: '需要提取码' },
  }) });
  await assert.rejects(() => q.transfer('https://pan.quark.cn/s/abc123'), /41008/);
});
