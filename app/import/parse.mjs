// 把用户粘贴的任意文本变成夸克分享链接候选。纯函数、无网络、无副作用。
const RE = /https?:\/\/pan\.quark\.cn\/s\/([0-9A-Za-z]{6,40})/g;

const lineAt = (text, i) => {
  const s = text.lastIndexOf('\n', i) + 1;
  const e = text.indexOf('\n', i);
  return text.slice(s, e === -1 ? text.length : e);
};

// 提取码只在同一行找；找不到就留 null，绝不猜测
const pwdAt = (text, i) => {
  const m = lineAt(text, i).match(/(?:pwd=|[提取]{2}码[:：]?\s*)([0-9A-Za-z]{4})(?![0-9A-Za-z])/);
  return m ? m[1] : null;
};

export function parseLinks(text) {
  const seen = new Map();
  for (const m of String(text ?? '').matchAll(RE)) {
    const id = m[1];
    if (!seen.has(id)) seen.set(id, { id, url: `https://pan.quark.cn/s/${id}`, pwd: pwdAt(text, m.index) });
  }
  return [...seen.values()];
}
