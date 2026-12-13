import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as store from '../app/import/store.mjs';

test('导入列表：去重、删除、清理，且文件权限 0600', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rage4k-store-'));
  try {
    assert.equal(store.add(dir, [{ id: 'a', url: 'u1', pwd: null }]), 1);
    assert.equal(store.add(dir, [{ id: 'a', url: 'u1', pwd: null }, { id: 'b', url: 'u2', pwd: 'x' }]), 2);
    assert.deepEqual(store.list(dir).map(r => r.id), ['a', 'b']);
    assert.equal(fs.statSync(path.join(dir, 'imports.json')).mode & 0o777, 0o600);
    assert.equal(store.remove(dir, 'a'), 1);
    store.purge(dir);
    assert.deepEqual(store.list(dir), []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
