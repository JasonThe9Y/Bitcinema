// 只访问本机回环上的 OpenList；不解析分享页、不代填提取码。
const j = async (res) => {
  const body = await res.json();
  if (body.code !== 200) throw new Error(body.message || `openlist HTTP ${res.status}`);
  return body.data;
};

const post = (base, path, body, token) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) },
    body: JSON.stringify(body),
  }).then(j);

// 首次启动的 admin 密码由调用方生成并存进凭据管理器；之后每次都用它登录
export const login = (base, password, username = 'admin') =>
  post(base, '/api/auth/login', { username, password }).then(d => d.token);

// cookie 只在这里被交给 OpenList（它会自己存进 data 目录，见 README「已知边界」）
export async function ensureStorage(base, token, cookie, mount = '/quark') {
  const listMount = async () =>
    ((await fetch(`${base}/api/admin/storage/list`, { headers: { Authorization: token } }).then(j)).content || [])
      .find(s => s.mount_path === mount);
  const body = {
    mount_path: mount, driver: 'Quark', order: 0, cache_expiration: 30,
    status: 'work', remark: '本机', addition: JSON.stringify({ cookie }),
  };
  try {
    const hit = await listMount();
    return await post(base, hit ? '/api/admin/storage/update' : '/api/admin/storage/create', hit ? { ...body, id: hit.id } : body, token);
  } catch (e) {
    // cookie 无效时 OpenList 先落库再报 500：这里不拦，让 ls 时给出真实原因
    const after = await listMount();
    if (after) return after;
    throw e;
  }
}

export function client({ base, token }) {
  return {
    list: async (dir = '/') => (await post(base, '/api/fs/list', { path: dir, page: 1, per_page: 0, refresh: false }, token)).content || [],
    // 播放直链：只在本机内使用，不要复制粘贴出去
    url: async (p) => {
      const d = await post(base, '/api/fs/get', { path: p }, token);
      return d.raw_url || d.url;
    },
  };
}
