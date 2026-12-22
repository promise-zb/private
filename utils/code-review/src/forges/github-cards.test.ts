import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findingKey } from '../report.js';
import type { Finding } from '../types.js';
import { canApprove, commentTarget, FIXED_REPLY, pendingCards, staleThreads } from './github-cards.js';

const finding: Finding = {
  severity: 'P3',
  file: 'src/a.ts',
  line: 2,
  title: '格式不一致',
  detail: 'oxfmt',
  source: 'rule',
  ruleId: 'javascript.oxfmt',
};

test('commentTarget 给有行号的问题发行内卡片，给仓库级问题发文件卡片', () => {
  assert.deepEqual(commentTarget(finding, 'fallback.ts'), {
    path: 'src/a.ts',
    line: 2,
    side: 'RIGHT',
    body: '',
  });
  assert.deepEqual(commentTarget({ ...finding, file: '', line: 0 }, 'fallback.ts'), {
    path: 'fallback.ts',
    subject_type: 'file',
    body: '',
  });
});

test('已有卡片不重复发，消失的问题对应卡片视为过期', () => {
  const key = findingKey(finding);
  const open = [{ id: 't1', isResolved: false, key }];
  const resolved = [{ id: 't1', isResolved: true, key }];
  assert.equal(pendingCards([finding], open).length, 0);
  assert.equal(pendingCards([finding], resolved).length, 0);
  assert.equal(staleThreads([], open).length, 1);
  assert.equal(canApprove([], open), false);
  assert.equal(canApprove([], resolved), true);
  assert.equal(canApprove([finding], resolved), true);
  assert.equal(canApprove([finding], []), false);
  assert.equal(canApprove([{ ...finding, severity: 'P2' }], resolved), false);
  assert.equal(FIXED_REPLY, '复检确认已修复。');
});
