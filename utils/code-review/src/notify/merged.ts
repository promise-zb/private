import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { runCmd } from '../cmd.js';
import { loadConfig } from '../config.js';
import { renderMergedWecom, renderMergedWecomCard, type MergedPullRequest } from '../report.js';
import { sendWecomCard, sendWecomMarkdown } from './wecom.js';

interface GitHubClosedEvent {
  readonly action?: string;
  readonly pull_request?: {
    readonly merged?: boolean;
    readonly number?: number;
    readonly title?: string;
    readonly html_url?: string;
    readonly merged_by?: { readonly login?: string };
    readonly base?: { readonly ref?: string };
    readonly head?: { readonly ref?: string };
  };
}

export async function notifyMergedPullRequest(cwd: string): Promise<string[]> {
  const root = await repoRoot(cwd);
  const config = await loadConfig(root);
  if (!config.notify) return ['notify: false，跳过企业微信通知'];
  const pr = await readMergedPullRequest(root);
  if (!pr) return ['当前不是已合并的 PR，跳过企业微信通知'];
  const webhook = process.env.WECOM_WEBHOOK_URL?.trim();
  if (!webhook) return ['未设置 WECOM_WEBHOOK_URL，跳过企业微信通知'];
  return [
    await sendWecomCard(webhook, renderMergedWecomCard(pr)),
    await sendWecomMarkdown(webhook, renderMergedWecom(pr)),
  ];
}

async function readMergedPullRequest(root: string): Promise<MergedPullRequest | undefined> {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) return undefined;
  let event: GitHubClosedEvent;
  try {
    event = JSON.parse(await readFile(eventPath, 'utf8')) as GitHubClosedEvent;
  } catch {
    return undefined;
  }
  const pr = event.pull_request;
  if (event.action !== 'closed' || !pr?.merged || !pr.number || !pr.html_url) return undefined;
  return {
    repo: process.env.GITHUB_REPOSITORY || basename(root),
    number: pr.number,
    title: pr.title?.trim() || `PR #${pr.number}`,
    url: pr.html_url,
    base: pr.base?.ref || 'base',
    head: pr.head?.ref || 'head',
    mergedBy: pr.merged_by?.login,
  };
}

async function repoRoot(cwd: string): Promise<string> {
  const result = await runCmd('git', ['rev-parse', '--show-toplevel'], cwd);
  if (result.code !== 0) throw new Error('当前目录不是 git 仓库');
  return result.stdout.trim();
}
