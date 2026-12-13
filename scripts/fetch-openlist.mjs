// 构建期下载 OpenList 官方 release 到 vendor/（二进制不入库、不随源码分发）。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const API = 'https://api.github.com/repos/OpenListTeam/OpenList/releases/latest';
const osName = { darwin: 'darwin', win32: 'windows' }[process.platform];
const arch = { arm64: 'arm64', x64: 'amd64' }[process.arch];
if (!osName || !arch) throw new Error(`不支持的平台 ${process.platform}/${process.arch}`);

const rel = await (await fetch(API, { headers: { 'User-Agent': 'rage-4k' } })).json();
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
fs.writeFileSync(pkg, Buffer.from(await (await fetch(asset.browser_download_url)).arrayBuffer()));
if (asset.name.endsWith('.zip')) execFileSync('unzip', ['-o', '-q', pkg, '-d', out]);
else execFileSync('tar', ['-xzf', pkg, '-C', out]);
fs.rmSync(pkg);
const bin = path.join(out, process.platform === 'win32' ? 'openlist.exe' : 'openlist');
if (process.platform !== 'win32') fs.chmodSync(bin, 0o755);
console.log('openlist →', bin, `(${rel.tag_name})`);
