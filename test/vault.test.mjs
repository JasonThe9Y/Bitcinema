// 默认跳过：真实读写会碰系统钥匙串，CI/陌生人机器上不该弹窗。
// 本机验证：RAGE4K_VAULT_TEST=1 node --test test/vault.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vault from '../app/auth/vault.mjs';

test('凭据往返读写与删除', { skip: process.env.RAGE4K_VAULT_TEST !== '1' }, async () => {
  const key = 'rage4k.test.roundtrip';
  await vault.set(key, 'SENTINEL-VALUE');
  assert.equal(await vault.get(key), 'SENTINEL-VALUE');
  await vault.del(key);
  await assert.rejects(() => vault.get(key));
});
