import assert from 'node:assert/strict';
import { test } from 'node:test';
import { notifyOutcome, renderConsoleDeployCard, renderConsoleDeployMarkdown } from './notify_console_wecom.mjs';

const base = {
  app: 'login',
  action: 'deploy',
  ok: true,
  time: '2026-12-24 10:15:43',
  tag: 'v1.0.0-202612241015-3f9534a8-hybrid',
  branch: 'main',
  commit: 'feat: 按子应用部署\n\n详细说明',
  actor: 'promise-zb',
  pipelineUrl: 'https://github.com/promise-zb/private/actions/runs/1',
  logUrl: 'https://github.com/promise-zb/private/actions/runs/1',
};

test('部署成功卡片带上版本、分支、提交和跳转', () => {
  const card = renderConsoleDeployCard(base);
  assert.equal(card.main_title.title, '[console] login 应用部署成功!');
  assert.equal(card.main_title.desc, 'Promise');
  assert.equal(card.source.desc_color, 3);
  assert.equal(card.emphasis_content.title, '成功');
  assert.deepEqual(
    card.horizontal_content_list.map((item) => item.keyname),
    ['执行时间', '镜像版本', '当前分支', '最新提交'],
  );
  assert.equal(card.horizontal_content_list[3].value, 'feat: 按子应用部署');
  assert.equal(card.jump_list[0].title, '查看 Pipeline');
  assert.equal(card.jump_list[1].title, '查看 JOB 日志');
  assert.equal(card.card_action.url, base.pipelineUrl);
});

test('部署失败卡片标成失败', () => {
  const card = renderConsoleDeployCard({
    ...base,
    app: 'gateway',
    ok: false,
    actor: 'other-user',
  });
  assert.equal(card.main_title.title, '[console] gateway 应用部署失败!');
  assert.equal(card.main_title.desc, 'other-user');
  assert.equal(card.source.desc_color, 2);
  assert.equal(card.emphasis_content.title, '失败');
});

test('markdown 回退带上字段和 @', () => {
  const text = renderConsoleDeployMarkdown(base);
  assert.match(text, /应用部署成功/);
  assert.match(text, /镜像版本：v1\.0\.0-202612241015-3f9534a8-hybrid/);
  assert.match(text, /<@Promise>/);
});

test('按流水线结果判断通知成败', () => {
  assert.deepEqual(
    notifyOutcome({ DO_DEPLOY: 'true', DO_IMAGE: 'true', RESULT_IMAGE: 'success', RESULT_DEPLOY: 'success' }),
    {
      action: 'deploy',
      ok: true,
    },
  );
  assert.deepEqual(notifyOutcome({ DO_DEPLOY: 'true', RESULT_DEPLOY: 'failure' }), {
    action: 'deploy',
    ok: false,
  });
  assert.deepEqual(notifyOutcome({ DO_DEPLOY: 'false', DO_IMAGE: 'true', RESULT_IMAGE: 'success' }), {
    action: 'image',
    ok: true,
  });
  assert.deepEqual(
    notifyOutcome({ DO_DEPLOY: 'true', DO_IMAGE: 'true', RESULT_IMAGE: 'failure', RESULT_DEPLOY: 'skipped' }),
    {
      action: 'image',
      ok: false,
    },
  );
  assert.deepEqual(
    notifyOutcome({
      DO_DEPLOY: 'true',
      DO_IMAGE: 'true',
      CAN_DEPLOY: 'false',
      RESULT_IMAGE: 'success',
      RESULT_DEPLOY: 'skipped',
    }),
    {
      action: 'deploy',
      ok: false,
      skipped: true,
    },
  );
  assert.equal(notifyOutcome({ DO_DEPLOY: 'false', DO_IMAGE: 'false' }), undefined);
  assert.deepEqual(notifyOutcome({ DO_DEPLOY: 'true', DO_IMAGE: 'false', RESULT_DEPLOY: 'skipped' }), {
    action: 'deploy',
    ok: false,
    skipped: true,
  });
});

test('未配置 Secret 时卡片写明未部署', () => {
  const card = renderConsoleDeployCard({
    ...base,
    ok: false,
    skipped: true,
  });
  assert.equal(card.main_title.title, '[console] login 未部署!');
  assert.equal(card.emphasis_content.title, '未部署');
});
