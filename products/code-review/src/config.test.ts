import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeConfig } from './config.js';

test('mergeConfig 可关闭通知并追加入 ignore', () => {
  const config = mergeConfig({ engine: 'none', notify: false, ignore: ['coverage/**'] });
  assert.equal(config.engine, 'none');
  assert.equal(config.notify, false);
  assert.equal(config.ignore.includes('coverage/**'), true);
  assert.equal(config.ignore.includes('pnpm-lock.yaml'), true);
});
