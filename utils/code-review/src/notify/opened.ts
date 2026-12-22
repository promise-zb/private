import { readFile } from 'node:fs/promises';
import { runCmd } from '../cmd.js';
import { loadConfig } from '../config.js';
import { renderOpenedWecom, type OpenedPullRequest } from '../report.js';
import { sendWecomMarkdown } from './wecom.js';

interface GitHubOpenedEvent {
  readonly action?: string;
  readonly pull_request?: {
    readonly number?: number;
    readonly title?: string;
    readonly html_url?: string;
    readonly user?: { readonly login?: string };
    readonly head?: { readonly repo?: { readonly full_name?: string } | null };
    readonly base?: { readonly repo?: { readonly full_name?: string } };
  };
}

export async function notifyOpenedPullRequest(cwd: string): Promise<string[]> {
  const root = await repoRoot(cwd);
  const config = await loadConfig(root);
  if (!config.notify) return ['notify: false，跳过企业微信通知'];
  const pr = await readOpenedPullRequest();
  if (!pr) return ['当前不是新建的同仓库 PR，跳过企业微信通知'];
  const webhook = process.env.WECOM_WEBHOOK_URL?.trim();
  if (!webhook) return ['未设置 WECOM_WEBHOOK_URL，跳过企业微信通知'];
  return [await sendWecomMarkdown(webhook, renderOpenedWecom(pr))];
}

async function readOpenedPullRequest(): Promise<OpenedPullRequest | undefined> {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) return undefined;
  let event: GitHubOpenedEvent;
  try {
    event = JSON.parse(await readFile(eventPath, 'utf8')) as GitHubOpenedEvent;
  } catch {
    return undefined;
  }
  const pr = event.pull_request;
  if (event.action !== 'opened' || !pr?.number || !pr.html_url) return undefined;
  const head = pr.head?.repo?.full_name;
  const base = pr.base?.repo?.full_name;
  if (!head || !base || head !== base) return undefined;
  return {
    number: pr.number,
    title: pr.title?.trim() || `PR #${pr.number}`,
    url: pr.html_url,
    author: pr.user?.login,
  };
}

async function repoRoot(cwd: string): Promise<string> {
  const result = await runCmd('git', ['rev-parse', '--show-toplevel'], cwd);
  if (result.code !== 0) throw new Error('当前目录不是 git 仓库');
  return result.stdout.trim();
}
