#!/usr/bin/env node
/**
 * 打印 console 子应用镜像 tag：
 *   v{package.json version}-{YYYYMMDDHHmm}-{commit 前 8 位}-hybrid
 *
 * 用法：
 *   node scripts/deploy/console_image_tag.mjs login
 *   node scripts/deploy/console_image_tag.mjs gateway
 *
 * 环境变量（可选）：
 *   IMAGE_TIME — 覆盖时间，格式 YYYYMMDDHHmm；未设时用 Asia/Shanghai 当前时间
 *   GIT_SHA — 覆盖 commit；未设时读当前 HEAD
 *
 * 只打印当前时间：
 *   node scripts/deploy/console_image_tag.mjs --time
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listWorkspaceAppNames, REPO_ROOT } from './repo_apps.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function shanghaiStamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}${get('month')}${get('day')}${get('hour')}${get('minute')}`;
}

function gitSha8() {
  const fromEnv = (process.env.GIT_SHA ?? '').trim();
  if (fromEnv) return fromEnv.slice(0, 8);
  return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8' }).trim().slice(0, 8);
}

function readVersion(app) {
  const pkgPath =
    app === 'gateway'
      ? path.join(REPO_ROOT, 'package.json')
      : path.join(REPO_ROOT, 'apps/console', app, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    console.error(`找不到 ${path.relative(REPO_ROOT, pkgPath)}`);
    process.exit(1);
  }
  const version = JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version;
  if (!version || version === '0.0.0') {
    console.error(`${path.relative(REPO_ROOT, pkgPath)} 的 version 须先改为 1.0.0 或更高`);
    process.exit(1);
  }
  return version;
}

const app = (process.argv[2] ?? '').trim();
if (app === '--time') {
  process.stdout.write(`${shanghaiStamp()}\n`);
  process.exit(0);
}
const apps = listWorkspaceAppNames();
if (!app || (app !== 'gateway' && !apps.includes(app))) {
  console.error(
    `用法: node ${path.relative(REPO_ROOT, path.join(__dirname, 'console_image_tag.mjs'))} <${['gateway', ...apps].join('|')}>`,
  );
  process.exit(1);
}

const time = (process.env.IMAGE_TIME ?? '').trim() || shanghaiStamp();
if (!/^\d{12}$/.test(time)) {
  console.error('IMAGE_TIME 须为 YYYYMMDDHHmm');
  process.exit(1);
}

const sha = gitSha8();
if (!/^[0-9a-f]{8}$/i.test(sha)) {
  console.error('commit id 前 8 位无效');
  process.exit(1);
}

process.stdout.write(`v${readVersion(app)}-${time}-${sha.toLowerCase()}-hybrid\n`);
