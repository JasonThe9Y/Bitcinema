// 文件名 → 片名/年份/季集。纯函数：不联网、不看文件系统。
const VIDEO = /\.(mkv|mp4|ts|m2ts|avi)$/i;
// 画质词、编码、音轨、字幕组标记：都不属于片名
const NOISE = /\b(4k|2160p|1080p|720p|remux|hevc|h\.?265|h\.?264|x265|x264|dv|dovi|hdr10\+?|hdr|sdr|bluray|web-?dl|webrip|web|dl|hdtv|xvid|eac3|ac3|ddp?[\d.]*|dts(-hd)?|truehd|atmos|aac|flac|10bit|8bit|hq)\b/gi;
const CN_NOISE = /(国英双音|国语|粤语|英语|中字|简繁|内嵌|外挂|蓝光|原盘|合集|全\d+集|修复版|加长版|导演剪辑版)/g;
const SEP = /[\[\]\(\)（）【】《》{}·_,，.、\-—+~:：]+/g;
const TAG = /^\s*[\[【][^\]】]{0,14}[\]】]\s*/;   // [电影] / 【4K】 这类标签

export function parseName(raw = '') {
  let name = String(raw).replace(VIDEO, '').replace(TAG, '');
  const dirLike = name.replace(SEP, ' ').trim();

  // 季集：S02E05 / 第2季第5集
  const se = dirLike.match(/S(\d{1,2})\s*E(\d{1,3})/i) || dirLike.match(/第\s*(\d{1,2})\s*季.*?第\s*(\d{1,3})\s*集/);
  const season = se ? Number(se[1]) : null;
  const episode = se ? Number(se[2]) : null;

  // 年份：跳过句首那个（"1917.2019" 里 1917 是片名），取第一个不在句首的
  const years = [...dirLike.matchAll(/(19\d{2}|20\d{2})/g)];
  const hit = years.find(m => m.index > 0) || years[0];
  const year = hit ? Number(hit[1]) : null;

  // 片名：年份之前那段；年份在句首或没有年份就整段
  let title = hit && hit.index > 0 ? dirLike.slice(0, hit.index) : dirLike;
  title = title
    .replace(/\bS\d{1,2}\s*E\d{1,3}\b/gi, ' ')     // 季集标记不属于片名
    .replace(/\bE\d{1,3}\b/gi, ' ')
    .replace(NOISE, ' ').replace(CN_NOISE, ' ').replace(SEP, ' ')
    .replace(/\s+/g, ' ').trim();
  if (!title) title = dirLike.replace(SEP, ' ').trim();
  return { title, year, season, episode };
}

export const isVideo = name => VIDEO.test(name);

// 标题相近：忽略空格/标点，允许互相包含（"终结者2" vs "终结者2：审判日"）
export const sameTitle = (a = '', b = '') => {
  const n = s => s.toLowerCase().replace(/[\s\p{P}]/gu, '');
  const x = n(a), y2 = n(b);
  if (!x || !y2) return false;
  if (x === y2) return true;
  const [long, short] = x.length > y2.length ? [x, y2] : [y2, x];
  if (!long.includes(short)) return false;
  // 「教父」vs「教父3」：只多一个 1–2 位数字尾巴的是续集，不能算同一部；
  // 但尾巴是 4 位年份（"盗梦空间" vs "盗梦空间 2010"）就是同一部。
  const tail = long.startsWith(short) ? long.slice(short.length) : '';
  if (/^\d+$/.test(tail)) return /^(19|20)\d{2}$/.test(tail);
  return true;
};
