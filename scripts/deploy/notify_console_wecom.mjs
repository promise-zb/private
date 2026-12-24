#!/usr/bin/env node
/**
 * 向企业微信群发送 console 子应用镜像/部署结果。
 * 未设置 WECOM_WEBHOOK_URL 时跳过。NOTIFY_DRY_RUN=1 时只打印将要发送的内容。
 */
import { pathToFileURL } from 'node:url';

const WECOM_BY_GITHUB = {
  'promise-zb': { userid: 'Promise', name: 'Promise' },
};

function required(name) {
  const value = (process.env[name] ?? '').trim();
  if (!value) {
    console.error(`缺少 ${name}`);
    process.exit(1);
  }
  return value;
}

function shanghaiNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

function firstLine(text) {
  return (text ?? '').split(/\r?\n/, 1)[0].trim();
}

function actorOf(login) {
  if (!login) return undefined;
  return WECOM_BY_GITHUB[login] ?? { userid: '', name: login };
}

export function notifyOutcome(env = process.env) {
  const doDeploy = (env.DO_DEPLOY ?? '').trim() === 'true';
  const doImage = (env.DO_IMAGE ?? '').trim() === 'true';
  if (!doDeploy && !doImage) return undefined;
  const prepareOk = (env.RESULT_PREPARE ?? 'success').trim() === 'success';
  const buildOk = (env.RESULT_BUILD ?? 'success').trim() === 'success';
  if (!prepareOk || (!buildOk && doImage)) {
    return { action: doImage ? 'image' : 'deploy', ok: false };
  }
  const canDeploy = (env.CAN_DEPLOY ?? '').trim();
  const deployResult = (env.RESULT_DEPLOY ?? '').trim();
  const imageOk = (env.RESULT_IMAGE ?? '').trim() === 'success';
  if (doImage && !imageOk) return { action: 'image', ok: false };
  if (canDeploy === 'false' && doImage && imageOk) {
    return { action: 'image', ok: true };
  }
  if (doDeploy && (canDeploy === 'false' || deployResult === 'skipped')) {
    return { action: 'deploy', ok: false, skipped: true };
  }
  if (doDeploy && doImage) {
    return { action: 'deploy', ok: deployResult === 'success' };
  }
  const action = doDeploy ? 'deploy' : 'image';
  const ok = doDeploy ? deployResult === 'success' : (env.RESULT_IMAGE ?? '').trim() === 'success';
  return { action, ok };
}

export function renderConsoleDeployMarkdown(input) {
  const action = input.action === 'image' ? '镜像构建' : '应用部署';
  const result = input.skipped ? '未部署' : input.ok ? '成功' : '失败';
  const title = input.skipped ? `[console] ${input.app} 未部署!` : `[console] ${input.app} ${action}${result}!`;
  const color = input.ok && !input.skipped ? 'info' : 'warning';
  const actor = actorOf(input.actor);
  const mention = actor?.userid ? `<@${actor.userid}>` : actor?.name ? `@${actor.name}` : '';
  const lines = [
    `## <font color="${color}">${title}</font>`,
    '',
    `> 执行时间：${input.time}`,
    `> 镜像版本：${input.tag || '-'}`,
    `> 当前分支：${input.branch}`,
    `> 最新提交：${firstLine(input.commit) || '-'}`,
    '',
    `[查看 Pipeline](${input.pipelineUrl}) · [查看 JOB 日志](${input.logUrl || input.pipelineUrl})`,
  ];
  if (mention) lines.push('', mention);
  return lines.join('\n');
}

async function postWecom(webhook, payload) {
  const res = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => undefined);
  if (!res.ok || body?.errcode !== 0) {
    throw new Error(body?.errmsg ?? `HTTP ${res.status}`);
  }
}

async function main() {
  const outcome = notifyOutcome();
  if (!outcome) {
    console.error('当前流水线既不打镜像也不部署，跳过企业微信通知');
    return;
  }
  const input = {
    app: required('APP'),
    action: outcome.action,
    ok: outcome.ok,
    skipped: outcome.skipped,
    time: (process.env.NOTIFY_TIME ?? '').trim() || shanghaiNow(),
    tag: (process.env.TAG ?? '').trim(),
    branch: required('BRANCH'),
    commit: (process.env.COMMIT_MESSAGE ?? '').trim(),
    actor: (process.env.ACTOR ?? '').trim(),
    pipelineUrl: required('PIPELINE_URL'),
    logUrl: (process.env.LOG_URL ?? '').trim(),
  };
  const markdown = renderConsoleDeployMarkdown(input);
  if ((process.env.NOTIFY_DRY_RUN ?? '').trim() === '1') {
    process.stdout.write(`${markdown}\n`);
    return;
  }
  const webhook = (process.env.WECOM_WEBHOOK_URL ?? '').trim();
  if (!webhook) {
    console.error('未设置 WECOM_WEBHOOK_URL，跳过企业微信通知');
    return;
  }
  try {
    await postWecom(webhook, { msgtype: 'markdown', markdown: { content: markdown.slice(0, 4000) } });
    console.error('已发送企业微信通知');
  } catch (err) {
    console.error(`企业微信通知发送失败：${err instanceof Error ? err.message : err}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
