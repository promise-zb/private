#!/usr/bin/env node
/**
 * 根据 git diff 判断要单独打镜像的 console 应用。
 *
 * 用法：
 *   node scripts/deploy/detect_changed_console_apps.mjs
 *   node scripts/deploy/detect_changed_console_apps.mjs --scope login
 *   node scripts/deploy/detect_changed_console_apps.mjs --base <sha> --head <sha>
 *
 * 标准输出 JSON：{"apps":["login"],"gateway":false}
 */
import { execFileSync } from 'node:child_process';
import { listWorkspaceAppNames, REPO_ROOT } from './repo_apps.mjs';

const SHARED_EXACT = [
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'package.json',
  'turbo.json',
  'Dockerfile',
  'nginx.main.conf.template',
  'nginx.micro.conf.template',
];

const SHARED_PREFIXES = ['packages/', 'api/', 'scripts/'];

const WORKFLOW_PATHS = ['.github/workflows/console-app.yml', '.github/workflows/console-docker.yml'];

const GATEWAY_PATHS = [
  'Dockerfile.gateway',
  'nginx.gateway.conf',
  'docker-compose.yml',
  'docker-compose.prod.yml',
  ...WORKFLOW_PATHS,
];

function argValue(flag) {
  const i = process.argv.indexOf(flag);
  if (i === -1) return '';
  return (process.argv[i + 1] ?? '').trim();
}

function assertGitRef(ref) {
  if (!/^[A-Za-z0-9._/~^-]+$/.test(ref)) {
    console.error(`非法 git 引用: ${ref}`);
    process.exit(1);
  }
}

function changedFiles(base, head) {
  assertGitRef(head);
  const args = ['diff', '--name-only'];
  if (base) {
    assertGitRef(base);
    args.push(`${base}...${head}`);
  } else {
    args.push(head);
  }
  const out = execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8' });
  return out
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

const apps = listWorkspaceAppNames();
const scope = argValue('--scope') || (process.env.DEPLOY_SCOPE ?? '').trim();

if (scope && scope !== 'all') {
  if (scope === 'gateway') {
    process.stdout.write(`${JSON.stringify({ apps: [], gateway: true })}\n`);
    process.exit(0);
  }
  if (!apps.includes(scope)) {
    console.error(`未知应用: ${scope}`);
    process.exit(1);
  }
  process.stdout.write(`${JSON.stringify({ apps: [scope], gateway: false })}\n`);
  process.exit(0);
}

if (scope === 'all') {
  process.stdout.write(`${JSON.stringify({ apps, gateway: true })}\n`);
  process.exit(0);
}

const head = argValue('--head') || process.env.GITHUB_SHA || 'HEAD';
let base = argValue('--base') || process.env.DETECT_BASE || '';
if (!base || /^0+$/.test(base)) {
  try {
    base = execFileSync('git', ['rev-parse', 'HEAD~1'], { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
  } catch {
    process.stdout.write(`${JSON.stringify({ apps, gateway: true })}\n`);
    process.exit(0);
  }
}

const files = changedFiles(base, head);
const shared = files.some(
  (f) => SHARED_EXACT.includes(f) || WORKFLOW_PATHS.includes(f) || SHARED_PREFIXES.some((p) => f.startsWith(p)),
);
const gateway = shared || files.some((f) => GATEWAY_PATHS.includes(f));
const touched = new Set();

if (shared) {
  for (const name of apps) touched.add(name);
} else {
  for (const file of files) {
    const m = file.match(/^apps\/console\/([^/]+)\//);
    if (m && apps.includes(m[1])) touched.add(m[1]);
    if (file.startsWith('utils/wechat-account-article/') && apps.includes('poetry')) touched.add('poetry');
  }
}

process.stdout.write(
  `${JSON.stringify({
    apps: apps.filter((name) => touched.has(name)),
    gateway,
  })}\n`,
);
