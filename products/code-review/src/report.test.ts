import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderFindingComment, renderMarkdown, renderWecom } from './report.js';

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
  assert.match(wecom, /src\/a.ts:8/);
  assert.match(wecom, /查看 Pipeline/);
  assert.match(wecom, /当前改动：/);
  assert.match(wecom, /建议改为：改成 process.env.API_KEY/);
  const comment = renderFindingComment(finding);
  assert.match(comment, /当前改动：/);
  assert.match(comment, /建议改为：/);
});
