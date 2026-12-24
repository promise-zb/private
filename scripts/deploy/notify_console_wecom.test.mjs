import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderConsoleDeployCard } from './notify_console_wecom.mjs';

test('部署成功卡片带上版本、分支、提交和跳转', () => {
  const card = renderConsoleDeployCard({
    app: 'login',
    action: 'deploy',
    ok: true,
    time: '2026-12-24 10:15:43',
    tag: 'v1.0.0-202612241015-3f9534a8-hybrid',
    branch: 'main',
    commit: 'feat: 按子应用部署',
    actor: 'promise-zb',
    pipelineUrl: 'https://github.com/promise-zb/private/actions/runs/1',
    logUrl: 'https://github.com/promise-zb/private/actions/runs/1',
  });
  assert.equal(card.main_title.title, '[console] login 应用部署成功!');
  assert.equal(card.main_title.desc, 'Promise');
  assert.equal(card.source.desc_color, 3);
  assert.equal(card.emphasis_content.title, '成功');
  assert.deepEqual(
    card.horizontal_content_list.map((item) => item.keyname),
    ['执行时间', '镜像版本', '当前分支', '最新提交'],
  );
  assert.equal(card.jump_list[0].title, '查看 Pipeline');
  assert.equal(card.jump_list[1].title, '查看 JOB 日志');
  assert.equal(card.card_action.url, 'https://github.com/promise-zb/private/actions/runs/1');
});

test('部署失败卡片标成失败', () => {
  const card = renderConsoleDeployCard({
    app: 'gateway',
    action: 'deploy',
    ok: false,
    time: '2026-12-24 10:15:43',
    tag: 'v1.0.0-202612241015-3f9534a8-hybrid',
    branch: 'main',
    commit: 'fix: 网关',
    actor: 'other-user',
    pipelineUrl: 'https://github.com/promise-zb/private/actions/runs/2',
  });
  assert.equal(card.main_title.title, '[console] gateway 应用部署失败!');
  assert.equal(card.main_title.desc, 'other-user');
  assert.equal(card.source.desc_color, 2);
  assert.equal(card.emphasis_content.title, '失败');
});
