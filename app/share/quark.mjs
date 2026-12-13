// 夸克网盘：分享链接 → 转存到自己网盘。只做转存所需的最小集合。
// cookie 由调用方从凭据管理器取出后传入，本模块不落盘、不打日志。
const BASE = 'https://drive-pc.quark.cn/1/clouddrive/';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
export const TARGET_DIR = '来自：分享';

export class QuarkError extends Error {}

export const shareId = link => {
  const m = String(link).match(/pan\.quark\.cn\/s\/([0-9A-Za-z]+)/);
  if (!m) throw new QuarkError('不是夸克分享链接（要以 pan.quark.cn/s/ 开头）');
  return m[1];
};

export function createQuark({ cookie, fetchImpl = fetch, targetDir = TARGET_DIR }) {
  if (!cookie) throw new QuarkError('缺少夸克 cookie：先运行 node bin/bitcinema.mjs login');

  const call = async (path, body) => {
    const headers = { Cookie: cookie, 'User-Agent': UA, Referer: 'https://pan.quark.cn/', Accept: 'application/json, text/plain, */*' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const r = await fetchImpl(BASE + path, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const d = await r.json().catch(() => ({ code: -1, message: `HTTP ${r.status}` }));
    if (d.code !== 0) throw new QuarkError(`夸克返回 ${d.code}: ${d.message || ''}`.trim());
    return d.data || {};
  };

  const token = async (pid, passcode = '') =>
    call('share/sharepage/token?pr=ucpro&fr=pc&uc_param_str=', { pwd_id: pid, passcode });

  const items = async (pid, stoken) => {
    const d = await call(`share/sharepage/detail?pr=ucpro&fr=pc&pwd_id=${pid}&stoken=${encodeURIComponent(stoken)}&pageno=1&pagesize=100&force=0&uc_param_str=`);
    return (d.list || []).map(f => ({ fid: f.fid, token: f.share_fid_token, name: f.file_name, dir: !!f.dir, size: f.size || 0 }));
  };

  const listDir = async (parent = '0') =>
    (await call(`file/sort?pr=ucpro&fr=pc&pdir_fid=${parent}&_page=1&_size=200&_fetch_total=1`)).list || [];

  const ensureTarget = async () => {
    const hit = (await listDir('0')).find(f => f.dir && f.file_name === targetDir);
    if (hit) return hit.fid;
    // 目录不存在就建一个；name 冲突时夸克会返回已存在的那个
    const d = await call('file', { pdir_fid: '0', file_name: targetDir, dir_path: '', dir_init_lock: false });
    return d.fid;
  };

  const waitTask = async (taskId, timeout = 300_000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const d = await call('task?pr=ucpro&fr=pc&task_id=' + taskId);
      if (d.status === 2) return true;
      if (d.status === 3) throw new QuarkError('转存任务失败：' + (d.message || ''));
      await new Promise(r => setTimeout(r, 1500));
    }
    throw new QuarkError('转存超时（内容太大或网盘排队，稍后去网盘里看有没有到）');
  };

  return {
    capacity: async () => {
      const d = await call('member?pr=ucpro&fr=pc&uc_param_str=');
      return { total: d.total_capacity || 0, used: d.use_capacity || 0, member: d.member_type };
    },
    // 转存整个分享（根目录下所有条目）。dry=true 只算大小不落盘。
    transfer: async (link, passcode = '', { dry = false } = {}) => {
      const pid = shareId(link);
      const t = await token(pid, passcode);
      if (!t.stoken) throw new QuarkError('拿不到分享令牌：链接可能失效，或需要提取码');
      const rows = await items(pid, t.stoken);
      if (!rows.length) throw new QuarkError('这个分享里没有内容');
      const need = rows.reduce((a, x) => a + x.size, 0);
      const cap = await (async () => {
        const d = await call('member?pr=ucpro&fr=pc&uc_param_str=');
        return { free: (d.total_capacity || 0) - (d.use_capacity || 0) };
      })();
      if (need && need > cap.free) throw new QuarkError(`网盘容量不够：需要 ${(need / 1e9).toFixed(1)} GB，剩余 ${(cap.free / 1e9).toFixed(1)} GB`);
      if (dry) return { dry: true, title: t.title || '', size: need, names: rows.map(r => r.name) };

      const to = await ensureTarget();
      const d = await call('share/sharepage/save?pr=ucpro&fr=pc&uc_param_str=', {
        fid_list: rows.map(r => r.fid),
        fid_token_list: rows.map(r => r.token),
        to_pdir_fid: to, pwd_id: pid, stoken: t.stoken, pdir_fid: '0', scene: 'link',
      });
      if (d.task_id) await waitTask(d.task_id);
      return { title: t.title || '', size: need, names: rows.map(r => r.name) };
    },
  };
}
