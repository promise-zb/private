import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderFindingComment, renderMarkdown, renderMergedWecom, renderWecom, renderWecomCard } from './report.js';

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

test('报告带出改动行和修改建议', () => {
  const finding = {
    severity: 'high' as const,
    file: 'src/a.ts',
    line: 8,
    title: '密钥写在源码里',
    detail: '这行把密钥写进了源码',
    snippet: 'const key = "***"',
    suggestion: '改成 process.env.API_KEY',
    source: 'rule' as const,
    ruleId: 'generic.generic-secret',
  };
  const report = {
    repo: 'demo',
    base: 'aaa',
    head: 'bbb',
    engine: 'cursor',
    findings: [finding],
    skippedEngineReason: undefined,
    links: { pipelineUrl: 'https://github.com/demo/actions/runs/1', pageUrl: 'https://github.com/demo/pull/1' },
  };
  const markdown = renderMarkdown(report);
  assert.match(markdown, /当前改动：/);
  assert.match(markdown, /const key = "\*\*\*"/);
  assert.match(markdown, /建议改为：改成 process.env.API_KEY/);
  const wecom = renderWecom(report);
  assert.match(wecom, /请处理/);
  assert.match(wecom, /color="warning"/);
  assert.match(wecom, /a.ts:8/);
  assert.match(wecom, /查看变更/);
  assert.match(wecom, /当前改动/);
  assert.match(wecom, /建议改为/);
  const card = renderWecomCard(report);
  assert.equal(card?.card_type, 'text_notice');
  assert.match(JSON.stringify(card), /请处理 · Code Review/);
  const comment = renderFindingComment(finding);
  assert.match(comment, /当前改动：/);
  assert.match(comment, /建议改为：/);
});

test('合并通知带上 PR 标题和链接', () => {
  const text = renderMergedWecom({
    repo: 'private',
    number: 1,
    title: 'fix: 代码优化',
    url: 'https://github.com/promise-zb/private/pull/1',
    base: 'main',
    head: 'dev',
    mergedBy: 'promise-zb',
  });
  assert.match(text, /PR 已合并/);
  assert.match(text, /#1 fix: 代码优化/);
  assert.match(text, /https:\/\/github.com\/promise-zb\/private\/pull\/1/);
});
