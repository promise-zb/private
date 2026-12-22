import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findingKey } from '../report.js';
import type { Finding } from '../types.js';
import { canApprove, commentTarget, pendingCards, staleThreads } from './github-cards.js';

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

test('已打开的卡片不重复发，消失的问题对应卡片视为过期', () => {
  const key = findingKey(finding);
  const threads = [{ id: 't1', isResolved: false, key }];
  assert.equal(pendingCards([finding], threads).length, 0);
  assert.equal(staleThreads([], threads).length, 1);
  assert.equal(canApprove([], threads), false);
  assert.equal(canApprove([], [{ ...threads[0]!, isResolved: true }]), true);
});
