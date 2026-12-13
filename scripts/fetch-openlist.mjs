// 构建期下载 OpenList 官方 release 到 vendor/（二进制不入库、不随源码分发）。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';

const API = 'https://api.github.com/repos/OpenListTeam/OpenList/releases/latest';
const osName = { darwin: 'darwin', win32: 'windows' }[process.platform];
const arch = { arm64: 'arm64', x64: 'amd64' }[process.arch];
if (!osName || !arch) throw new Error(`不支持的平台 ${process.platform}/${process.arch}`);

const rel = await (await fetch(API, { headers: { 'User-Agent': 'rage-4k' }, signal: AbortSignal.timeout(30_000) })).json();
const want = new RegExp(`openlist-${osName}-${arch}\\.(tar\\.gz|zip)$`, 'i');
const asset = (rel.assets || []).find(a => want.test(a.name));
if (!asset) {
  console.error('未找到匹配资源，可用资产如下：');
  for (const a of rel.assets || []) console.error(' -', a.name);
  process.exit(1);
}

const out = path.resolve('vendor');
fs.mkdirSync(out, { recursive: true });
const pkg = path.join(out, asset.name);
const mb = (asset.size / 1048576).toFixed(0);

// 55MB 上下，慢网要几分钟：必须打印进度，否则用户会当它卡死
console.log(`正在下载 ${asset.name}（约 ${mb}MB，${rel.tag_name}）…`);
const res = await fetch(asset.browser_download_url, { signal: AbortSignal.timeout(600_000) });
if (!res.ok) throw new Error(`下载失败 HTTP ${res.status}`);

let got = 0, mark = 0;
const body = Readable.fromWeb(res.body);
const sink = fs.createWriteStream(pkg);
body.on('data', c => {
  got += c.length;
  const pct = Math.floor((got / asset.size) * 100);
  if (pct >= mark + 10) { mark = pct - (pct % 10); process.stdout.write(`  ${mark}%\n`); }
});
await new Promise((ok, bad) => {
  body.pipe(sink).on('finish', ok).on('error', bad);
  body.on('error', bad);
});

if (asset.name.endsWith('.zip')) execFileSync('unzip', ['-o', '-q', pkg, '-d', out]);
else execFileSync('tar', ['-xzf', pkg, '-C', out]);
fs.rmSync(pkg);
const bin = path.join(out, process.platform === 'win32' ? 'openlist.exe' : 'openlist');
if (process.platform !== 'win32') fs.chmodSync(bin, 0o755);
console.log('openlist →', bin);
