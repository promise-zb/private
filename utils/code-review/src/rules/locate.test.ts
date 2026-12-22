import assert from 'node:assert/strict';
import { test } from 'node:test';
import { locateFromOutput } from './locate.js';

test('locateFromOutput 读出 clippy 箭头位置', () => {
  const loc = locateFromOutput('error: unused\n  --> src/lib.rs:12:5\n');
  assert.deepEqual(loc, { file: 'src/lib.rs', line: 12 });
});

test('locateFromOutput 读出 oxfmt 文件名', () => {
  const loc = locateFromOutput(
    'Checking formatting...\n\napps/console/main/src/pages/home/microApps.generated.ts (0ms)\n',
  );
  assert.deepEqual(loc, { file: 'apps/console/main/src/pages/home/microApps.generated.ts', line: 0 });
});

test('locateFromOutput 读出 gofmt 列出的文件', () => {
  const loc = locateFromOutput('pkg/foo.go\n');
  assert.deepEqual(loc, { file: 'pkg/foo.go', line: 0 });
});
