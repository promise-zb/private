import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderMarkdown } from './report.js';

test('renderMarkdown 在无问题时给出明确结论', () => {
  const text = renderMarkdown({
    repo: 'demo',
    base: 'aaa',
    head: 'bbb',
    engine: 'none',
    findings: [],
    skippedEngineReason: 'engine=none，只跑静态规则',
  });
  assert.match(text, /未发现需要报告的问题/);
});
