import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseNameStatus, shouldIgnore } from './git.js';

test('parseNameStatus 识别增删改', () => {
  const files = parseNameStatus('M\tsrc/a.ts\nA\tsrc/b.ts\nD\tsrc/c.ts\n');
  assert.deepEqual(files, [
    { path: 'src/a.ts', status: 'modified' },
    { path: 'src/b.ts', status: 'added' },
    { path: 'src/c.ts', status: 'deleted' },
  ]);
});

test('shouldIgnore 忽略 lockfile 和 dist', () => {
  assert.equal(shouldIgnore('pnpm-lock.yaml', ['pnpm-lock.yaml', 'dist/**']), true);
  assert.equal(shouldIgnore('dist/app.js', ['dist/**']), true);
  assert.equal(shouldIgnore('src/app.ts', ['dist/**']), false);
});
