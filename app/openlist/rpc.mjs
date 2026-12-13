// 只访问本机回环上的 OpenList；不解析分享页、不代填提取码。
export function client({ base, token }) {
  const call = async (method, body) => {
    const r = await fetch(`${base}/api/${method}`, {
      method: 'POST',
      headers: { Authorization: token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    if (j.code !== 200) throw new Error(j.message || `openlist ${method} failed`);
    return j.data;
  };

  return {
    list: (dir = '/') => call('fs/list', { path: dir, page: 1, per_page: 0, refresh: false }),
    // 返回播放直链（本地回环地址，含短期签名）
    async url(p) {
      const d = await call('fs/get', { path: p });
      return d.raw_url || d.url;
    },
  };
}
