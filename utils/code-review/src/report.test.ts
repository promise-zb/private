import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  needsAction,
  parseCardKey,
  renderFindingComment,
  renderMarkdown,
  renderMergedWecom,
  renderOpenedWecom,
  renderSummary,
  renderWecom,
  reviewBlockingMessages,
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
  assert.equal(
    wecom,
    [
      '## **PR** [!1](https://github.com/demo/pull/1) <font color="warning">PR 已评论，请处理</font>',
      '',
      '> P1:1，P2:0，P3:0',
      '> PR #1',
    ].join('\n'),
  );
  const comment = renderFindingComment(finding);
  assert.match(comment, /P1: 密钥写在源码里/);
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
  assert.equal(
    text,
    [
      '## **PR** [!1](https://github.com/demo/pull/1) <font color="warning">完成一轮评审，请先处理审查卡片</font>',
      '',
      '> P1:0，P2:0，P3:1',
      '> PR #1',
    ].join('\n'),
  );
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
  assert.equal(
    text,
    [
      '## <font color="info">PR 复检通过，可以合并</font>',
      '',
      '[!2344](https://github.com/demo/pull/2344) PR #2344',
    ].join('\n'),
  );
});

test('审查通知带上标题、作者和跳转', () => {
  const text = renderWecom({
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
  assert.equal(
    text,
    [
      '## **PR** [!4](https://github.com/promise-zb/private/pull/4) <font color="warning">PR 已评论，请处理</font>',
      '',
      '> P1:0，P2:1，P3:0',
      '> feat: AI工作台改用 grok 4.7',
      '',
      '<@Promise>',
    ].join('\n'),
  );
});

test('不同 PR 状态会换成对应通知标题', () => {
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
  assert.match(
    renderWecom({ ...base, findings: [finding], links: { ...base.links, trigger: 'updated' } }) ?? '',
    /PR 已更新 · 请再次处理/,
  );
  assert.match(
    renderWecom({ ...base, findings: [finding], links: { ...base.links, trigger: 'refresh' } }) ?? '',
    /已刷新审查 · 请再次处理/,
  );
  assert.match(
    renderWecom({
      ...base,
      findings: [{ ...finding, severity: 'P3', title: '格式不一致' }],
    }) ?? '',
    /完成一轮评审，请先处理审查卡片/,
  );
  assert.match(
    renderWecom({ ...base, findings: [], links: { ...base.links, trigger: 'updated' } }) ?? '',
    /PR 复检通过，可以合并/,
  );
  const longTitle = 'feat: AI工作台改用 grok 4.7，并约定用 pnpm dev 启动本地开发服务';
  assert.match(
    renderWecom({
      ...base,
      findings: [finding],
      links: { ...base.links, title: longTitle, trigger: 'updated' },
    }) ?? '',
    new RegExp(longTitle),
  );
});

test('新建 PR 立刻发出提醒', () => {
  const text = renderOpenedWecom({
    number: 5,
    title: 'fix: 按通行本校订楚辞',
    url: 'https://github.com/promise-zb/private/pull/5',
    author: 'promise-zb',
  });
  assert.equal(
    text,
    [
      '## **PR** [!5](https://github.com/promise-zb/private/pull/5) <font color="warning">新 PR · 请及时处理</font>',
      '',
      '> fix: 按通行本校订楚辞',
      '',
      '<@Promise>',
    ].join('\n'),
  );
});

test('未映射企业微信账号时仍写出 GitHub 作者', () => {
  const opened = renderOpenedWecom({
    number: 8,
    title: 'fix: demo',
    url: 'https://github.com/promise-zb/private/pull/8',
    author: 'other-user',
  });
  assert.equal(
    opened,
    [
      '## **PR** [!8](https://github.com/promise-zb/private/pull/8) <font color="warning">新 PR · 请及时处理</font>',
      '',
      '> fix: demo',
      '',
      '@other-user',
    ].join('\n'),
  );
  const merged = renderMergedWecom({
    repo: 'private',
    number: 8,
    title: 'fix: demo',
    url: 'https://github.com/promise-zb/private/pull/8',
    base: 'main',
    head: 'dev',
    mergedBy: 'other-user',
  });
  assert.equal(
    merged,
    [
      '## <font color="info">PR 已合并</font>',
      '',
      '@other-user [!8](https://github.com/promise-zb/private/pull/8) fix: demo',
      '> dev → main',
    ].join('\n'),
  );
});

test('标题里的换行会收成一行引用', () => {
  const text = renderOpenedWecom({
    number: 9,
    title: 'feat: 第一行\n第二行',
    url: 'https://github.com/promise-zb/private/pull/9',
    author: 'promise-zb',
  });
  assert.match(text, /> feat: 第一行 第二行/);
  assert.doesNotMatch(text, /> 第二行/);
});

test('群消息会转义标题里的 markdown 特殊字符', () => {
  const text = renderOpenedWecom({
    number: 9,
    title: 'feat: [click](https://evil.example) **bold** <@Promise>',
    url: 'https://github.com/promise-zb/private/pull/9',
    author: 'promise-zb',
  });
  assert.match(text, /> feat: \\\[click\\\]\(https:\/\/evil\.example\) \\\*\\\*bold\\\*\\\* ＜@Promise>/);
  assert.doesNotMatch(text, /> feat: \[click\]/);
  assert.match(text, /<@Promise>$/);
});

test('审查失败原因会全部报出，企业微信失败放在最后', () => {
  const finding = {
    severity: 'P2' as const,
    file: 'src/a.ts',
    line: 2,
    title: '缺少错误处理',
    detail: '失败后没有提示',
    source: 'engine' as const,
    ruleId: 'engine.cursor',
  };
  assert.deepEqual(
    reviewBlockingMessages(
      ['PUBLISH_FAILED: GitHub 评论失败：HTTP 403', '企业微信通知失败：invalid webhook'],
      [finding],
    ),
    ['审查卡片没有写回成功，复检通过前不得合并', '存在未处理的 P1/P2，复检通过前不得合并', '审查结果未能发到企业微信'],
  );
  assert.deepEqual(reviewBlockingMessages(['已发送企业微信通知'], []), []);
  assert.deepEqual(reviewBlockingMessages(['企业微信通知失败：timeout'], []), ['审查结果未能发到企业微信']);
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
  assert.equal(
    text,
    [
      '## <font color="info">PR 已合并</font>',
      '',
      '<@Promise> [!1](https://github.com/promise-zb/private/pull/1) fix: 代码优化',
      '> dev → main',
    ].join('\n'),
  );
});

test('P3 审查卡片标题写成 nit', () => {
  const comment = renderFindingComment({
    severity: 'P3',
    file: 'src/a.ts',
    line: 3,
    title: '格式不一致',
    detail: '缩进和换行还没对齐',
    snippet: 'const x=1',
    suggestion: '按 Oxfmt 格式化这一处',
    source: 'rule',
    ruleId: 'javascript.oxfmt',
  });
  assert.match(comment, /nit: 格式不一致/);
  assert.doesNotMatch(comment, /\[P3\]/);
});
