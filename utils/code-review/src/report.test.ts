import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  needsAction,
  parseCardKey,
  renderFindingComment,
  renderMarkdown,
  renderMergedWecom,
  renderSummary,
  renderWecom,
  renderWecomCard,
  renderWecomMention,
  findingKey,
  wrapDisplay,
} from './report.js';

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
    severity: 'P1' as const,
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
    links: {
      pipelineUrl: 'https://github.com/demo/actions/runs/1',
      pageUrl: 'https://github.com/demo/pull/1',
      number: 1,
    },
  };
  const markdown = renderMarkdown(report);
  assert.match(markdown, /请处理/);
  assert.match(markdown, /P1（请优先处理）/);
  assert.match(markdown, /\[P1\] 密钥写在源码里/);
  assert.match(markdown, /当前改动：/);
  assert.match(markdown, /const key = "\*\*\*"/);
  assert.match(markdown, /建议改为：\n改成 process.env.API_KEY/);
  const wecom = renderWecom(report);
  assert.equal(wecom, '[!1](https://github.com/demo/pull/1) PR 已评论，请处理!');
  const comment = renderFindingComment(finding);
  assert.match(comment, /\[P1\]/);
  assert.match(comment, /当前改动：/);
  assert.match(comment, /建议改为：/);
  assert.match(comment, /resolve 这张卡片/);
  assert.doesNotMatch(comment, /src\/a\.ts:8/);
  assert.match(markdown, /src\/a\.ts:8/);
  assert.equal(parseCardKey(comment), findingKey(finding));
  const summary = renderSummary(report);
  assert.match(summary, /每条问题单独成卡/);
  assert.match(summary, /刷新审查/);
  assert.doesNotMatch(summary, /密钥写在源码里/);
});

test('过长建议会换行，审查卡片不用横向拖很远', () => {
  const suggestion =
    'interface WorkerBindings 增加 ARK_API_KEY?: string；bindingsToEnv 使用 XAI_API_KEY: env.XAI_API_KEY ?? env.ARK_API_KEY；gate/routes 用 readServerEnv 读取备用 Key，README 注明迁移后删除旧变量。';
  const comment = renderFindingComment({
    severity: 'P2',
    file: 'backend/api-server/src/worker.ts',
    line: 46,
    title: '更名后缺少兼容',
    detail: '运行时读不到旧配置',
    snippet: 'XAI_API_KEY: env.XAI_API_KEY,',
    suggestion,
    source: 'engine',
    ruleId: 'engine.cursor',
  });
  const wrapped = wrapDisplay(suggestion);
  assert.ok(wrapped.includes('\n'));
  assert.ok(wrapped.split('\n').every((line) => line.length < suggestion.length));
  assert.match(comment, /建议改为：\n/);
  assert.doesNotMatch(comment, /建议改为：\n```/);
  assert.match(comment, new RegExp(wrapped.split('\n')[0]!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('只有 P3 时结论为有备注且不阻塞', () => {
  const text = renderMarkdown({
    repo: 'demo',
    base: 'aaa',
    head: 'bbb',
    engine: 'none',
    findings: [
      {
        severity: 'P3',
        file: 'src/a.ts',
        line: 2,
        title: '格式不一致',
        detail: 'oxfmt',
        source: 'rule',
        ruleId: 'javascript.oxfmt',
      },
    ],
    skippedEngineReason: undefined,
  });
  assert.match(text, /有备注/);
  assert.match(text, /不阻塞/);
  assert.match(text, /P3（备注，不阻塞）/);
  assert.equal(
    needsAction([
      {
        severity: 'P3',
        file: 'src/a.ts',
        line: 2,
        title: '格式不一致',
        detail: 'oxfmt',
        source: 'rule',
        ruleId: 'javascript.oxfmt',
      },
    ]),
    false,
  );
  assert.equal(
    needsAction([
      {
        severity: 'P2',
        file: 'src/a.ts',
        line: 2,
        title: '缺少错误处理',
        detail: '失败后没有提示',
        source: 'engine',
        ruleId: 'engine.cursor',
      },
    ]),
    true,
  );
});

test('还有审查卡片时群消息不提示可以合并', () => {
  const text = renderWecom({
    repo: 'demo',
    base: 'aaa',
    head: 'bbb',
    engine: 'cursor',
    findings: [
      {
        severity: 'P3',
        file: 'src/a.ts',
        line: 2,
        title: '格式不一致',
        detail: 'oxfmt',
        source: 'rule',
        ruleId: 'javascript.oxfmt',
      },
    ],
    skippedEngineReason: undefined,
    links: { pageUrl: 'https://github.com/demo/pull/1', number: 1 },
  });
  assert.equal(text, '[!1](https://github.com/demo/pull/1) PR 已评论，请先处理审查卡片');
});

test('复检通过时群消息提示可以合并', () => {
  const text = renderWecom({
    repo: 'demo',
    base: 'aaa',
    head: 'bbb',
    engine: 'cursor',
    findings: [],
    skippedEngineReason: undefined,
    links: { pageUrl: 'https://github.com/demo/pull/2344', number: 2344 },
  });
  assert.equal(text, '[!2344](https://github.com/demo/pull/2344) PR 可以合并');
});

test('审查通知卡片带上标题、作者和跳转', () => {
  const card = renderWecomCard({
    repo: 'promise-zb/private',
    base: 'aaa',
    head: 'bbb',
    engine: 'cursor',
    findings: [
      {
        severity: 'P2',
        file: 'src/a.ts',
        line: 2,
        title: '缺少错误处理',
        detail: '失败后没有提示',
        source: 'engine',
        ruleId: 'engine.cursor',
      },
    ],
    skippedEngineReason: undefined,
    links: {
      pageUrl: 'https://github.com/promise-zb/private/pull/4',
      number: 4,
      title: 'feat: AI工作台改用 grok 4.7',
      author: 'promise-zb',
      trigger: 'opened',
    },
  });
  assert.equal(card?.card_type, 'text_notice');
  assert.deepEqual(card?.main_title, { title: '新 PR · 请及时处理', desc: 'promise-zb/private' });
  assert.match(JSON.stringify(card), /!4 feat: AI工作台改用 grok 4.7/);
  assert.match(JSON.stringify(card), /Promise/);
  assert.equal(
    (card?.card_action as { url?: string } | undefined)?.url,
    'https://github.com/promise-zb/private/pull/4',
  );
  assert.equal(
    renderWecomMention({
      repo: 'promise-zb/private',
      base: 'aaa',
      head: 'bbb',
      engine: 'cursor',
      findings: [
        {
          severity: 'P2',
          file: 'src/a.ts',
          line: 2,
          title: '缺少错误处理',
          detail: '失败后没有提示',
          source: 'engine',
          ruleId: 'engine.cursor',
        },
      ],
      skippedEngineReason: undefined,
      links: {
        pageUrl: 'https://github.com/promise-zb/private/pull/4',
        number: 4,
        author: 'promise-zb',
        trigger: 'opened',
      },
    }),
    '<@Promise> [!4](https://github.com/promise-zb/private/pull/4) 新 PR 已评论，请处理!',
  );
});

test('不同 PR 状态会换成对应卡片标题', () => {
  const base = {
    repo: 'promise-zb/private',
    base: 'aaa',
    head: 'bbb',
    engine: 'cursor',
    skippedEngineReason: undefined,
    links: {
      pageUrl: 'https://github.com/promise-zb/private/pull/4',
      number: 4,
      title: 'feat: demo',
      author: 'promise-zb',
    },
  };
  const finding = {
    severity: 'P2' as const,
    file: 'src/a.ts',
    line: 2,
    title: '缺少错误处理',
    detail: '失败后没有提示',
    source: 'engine' as const,
    ruleId: 'engine.cursor',
  };
  assert.equal(
    (
      renderWecomCard({ ...base, findings: [finding], links: { ...base.links, trigger: 'updated' } })?.main_title as {
        title?: string;
      }
    ).title,
    'PR 已更新 · 请再次处理',
  );
  assert.equal(
    (
      renderWecomCard({ ...base, findings: [finding], links: { ...base.links, trigger: 'refresh' } })?.main_title as {
        title?: string;
      }
    ).title,
    '已刷新审查 · 请再次处理',
  );
  assert.equal(
    (
      renderWecomCard({
        ...base,
        findings: [{ ...finding, severity: 'P3', title: '格式不一致' }],
      })?.main_title as { title?: string }
    ).title,
    '完成一轮评审，请先处理审查卡片',
  );
  const passed = renderWecomCard({ ...base, findings: [], links: { ...base.links, trigger: 'updated' } });
  assert.equal((passed?.main_title as { title?: string }).title, 'PR 复检通过，可以合并');
  assert.equal((passed?.source as { desc_color?: number }).desc_color, 3);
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
