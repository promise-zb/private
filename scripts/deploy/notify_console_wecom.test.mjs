import assert from 'node:assert/strict';
import { test } from 'node:test';
import { notifyOutcome, renderConsoleDeployMarkdown } from './notify_console_wecom.mjs';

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

test('部署成功 markdown 带上版本、分支、提交、跳转和 @', () => {
  const text = renderConsoleDeployMarkdown(base);
  assert.match(text, /## <font color="info">\[console\] login 应用部署成功!<\/font>/);
  assert.match(text, /执行时间：2026-12-24 10:15:43/);
  assert.match(text, /镜像版本：v1\.0\.0-202612241015-3f9534a8-hybrid/);
  assert.match(text, /当前分支：main/);
  assert.match(text, /最新提交：feat: 按子应用部署/);
  assert.match(text, /\[查看 Pipeline\]\(https:\/\/github.com\/promise-zb\/private\/actions\/runs\/1\)/);
  assert.match(text, /\[查看 JOB 日志\]/);
  assert.match(text, /<@Promise>/);
});

test('部署失败 markdown 标成失败', () => {
  const text = renderConsoleDeployMarkdown({
    ...base,
    app: 'gateway',
    ok: false,
    actor: 'other-user',
  });
  assert.match(text, /## <font color="warning">\[console\] gateway 应用部署失败!<\/font>/);
  assert.match(text, /@other-user/);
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
      action: 'image',
      ok: true,
    },
  );
  assert.equal(notifyOutcome({ DO_DEPLOY: 'false', DO_IMAGE: 'false' }), undefined);
  assert.deepEqual(notifyOutcome({ DO_DEPLOY: 'true', DO_IMAGE: 'false', RESULT_DEPLOY: 'skipped' }), {
    action: 'deploy',
    ok: false,
    skipped: true,
  });
});

test('未配置 Secret 时 markdown 写明未部署', () => {
  const text = renderConsoleDeployMarkdown({
    ...base,
    ok: false,
    skipped: true,
  });
  assert.match(text, /## <font color="warning">\[console\] login 未部署!<\/font>/);
});
