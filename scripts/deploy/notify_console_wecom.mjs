#!/usr/bin/env node
/**
 * 向企业微信群发送 console 子应用镜像/部署结果。
 * 未设置 WECOM_WEBHOOK_URL 时跳过。NOTIFY_DRY_RUN=1 时只打印卡片 JSON。
 */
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

function actorLabel(login) {
  if (!login) return '';
  return WECOM_BY_GITHUB[login]?.name || login;
}

export function renderConsoleDeployCard(input) {
  const ok = input.ok;
  const action = input.action === 'image' ? '镜像构建' : '应用部署';
  const result = ok ? '成功' : '失败';
  const title = `[console] ${input.app} ${action}${result}!`;
  const pipeline = input.pipelineUrl;
  const logUrl = input.logUrl || pipeline;
  return {
    card_type: 'text_notice',
    source: {
      desc: ok ? '成功' : '失败',
      desc_color: ok ? 3 : 2,
    },
    main_title: {
      title,
      desc: actorLabel(input.actor),
    },
    emphasis_content: {
      title: result,
      desc: action,
    },
    horizontal_content_list: [
      { keyname: '执行时间', value: input.time },
      { keyname: '镜像版本', value: input.tag || '-' },
      { keyname: '当前分支', value: input.branch },
      { keyname: '最新提交', value: input.commit || '-' },
    ],
    jump_list: [
      { type: 1, url: pipeline, title: '查看 Pipeline' },
      { type: 1, url: logUrl, title: '查看 JOB 日志' },
    ],
    card_action: { type: 1, url: pipeline },
  };
}

async function sendCard(webhook, card) {
  const res = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ msgtype: 'template_card', template_card: card }),
  });
  const body = await res.json().catch(() => undefined);
  if (!res.ok || body?.errcode !== 0) {
    throw new Error(body?.errmsg ?? `HTTP ${res.status}`);
  }
}

async function main() {
  const webhook = (process.env.WECOM_WEBHOOK_URL ?? '').trim();
  const card = renderConsoleDeployCard({
    app: required('APP'),
    action: (process.env.NOTIFY_ACTION ?? 'deploy').trim() === 'image' ? 'image' : 'deploy',
    ok: (process.env.NOTIFY_OK ?? '').trim() === 'true',
    time: (process.env.NOTIFY_TIME ?? '').trim() || shanghaiNow(),
    tag: (process.env.TAG ?? '').trim(),
    branch: required('BRANCH'),
    commit: (process.env.COMMIT_MESSAGE ?? '').trim(),
    actor: (process.env.ACTOR ?? '').trim(),
    pipelineUrl: required('PIPELINE_URL'),
    logUrl: (process.env.LOG_URL ?? '').trim(),
  });
  if ((process.env.NOTIFY_DRY_RUN ?? '').trim() === '1') {
    process.stdout.write(`${JSON.stringify(card, null, 2)}\n`);
    return;
  }
  if (!webhook) {
    console.error('未设置 WECOM_WEBHOOK_URL，跳过企业微信通知');
    return;
  }
  await sendCard(webhook, card);
  console.error('已发送企业微信通知');
}

const entry = process.argv[1] && new URL(`file://${process.argv[1]}`).href === import.meta.url;
if (entry || process.argv[1]?.endsWith('notify_console_wecom.mjs')) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
