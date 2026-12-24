import { readFile } from 'node:fs/promises';
import { runCmd } from '../cmd.js';
import { loadConfig } from '../config.js';
import { isReviewSummary, renderOpenedWecom, type OpenedPullRequest } from '../report.js';
import { sendWecomMarkdown } from './wecom.js';

export const OPENED_NOTICE_LABEL = 'wecom-opened';
export const OPENED_NOTICE_MARKER = '<!-- wecom-opened -->';

interface GitHubOpenedEvent {
  readonly action?: string;
  readonly pull_request?: {
    readonly number?: number;
    readonly title?: string;
    readonly html_url?: string;
    readonly created_at?: string;
    readonly user?: { readonly login?: string };
    readonly head?: { readonly ref?: string; readonly repo?: { readonly full_name?: string } | null };
    readonly base?: { readonly repo?: { readonly full_name?: string } };
  };
}

export type OpenedNotifyAttempt = 'success' | 'failure' | 'cancelled' | 'skipped' | 'absent' | 'unknown';

export function shouldSendOpenedNotice(
  action: string | undefined,
  alreadyNotified: boolean,
  prior: OpenedNotifyAttempt = 'absent',
): boolean {
  if (alreadyNotified) return false;
  if (action === 'opened') return true;
  if (action !== 'synchronize') return false;
  return prior !== 'success' && prior !== 'unknown';
}

export function shouldSendOpenedNoticeWhenUnknown(action: string | undefined): boolean {
  return action === 'opened';
}

export async function notifyOpenedPullRequest(cwd: string): Promise<string[]> {
  const root = await repoRoot(cwd);
  const config = await loadConfig(root);
  if (!config.notify) return ['notify: false，跳过企业微信通知'];
  const pr = await readOpenedPullRequest();
  if (pr === 'skip-unknown') return ['无法确认是否已发送新 PR 通知，本轮跳过补发'];
  if (!pr) return ['当前不是新建的同仓库 PR，跳过企业微信通知'];
  if (!process.env.GITHUB_TOKEN?.trim() || !process.env.GITHUB_REPOSITORY?.trim()) {
    return ['企业微信通知失败：缺少 GITHUB_TOKEN 或 GITHUB_REPOSITORY'];
  }
  const webhook = process.env.WECOM_WEBHOOK_URL?.trim();
  if (!webhook) return ['未设置 WECOM_WEBHOOK_URL，跳过企业微信通知'];
  const sent = await sendWecomMarkdown(webhook, renderOpenedWecom(pr));
  if (sent.startsWith('企业微信通知失败')) return [sent];
  if (await markOpenedNotice(pr.number)) return [sent];
  if ((await hasOpenedNotice(pr.number)) === true) return [sent];
  return [`${sent}；未能记下发送标记`];
}

async function readOpenedPullRequest(): Promise<OpenedPullRequest | 'skip-unknown' | undefined> {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) return undefined;
  let event: GitHubOpenedEvent;
  try {
    event = JSON.parse(await readFile(eventPath, 'utf8')) as GitHubOpenedEvent;
  } catch {
    return undefined;
  }
  const pr = event.pull_request;
  if (!pr?.number || !pr.html_url) return undefined;
  const head = pr.head?.repo?.full_name;
  const base = pr.base?.repo?.full_name;
  if (!head || !base || head !== base) return undefined;
  if (event.action !== 'opened' && event.action !== 'synchronize') return undefined;
  const already = await hasOpenedNotice(pr.number);
  if (already === undefined) {
    if (!shouldSendOpenedNoticeWhenUnknown(event.action)) return 'skip-unknown';
  } else if (event.action === 'synchronize' && !already) {
    const prior = await previousNotifyAttempt(pr.number, pr.head?.ref, pr.created_at);
    if (!shouldSendOpenedNotice(event.action, false, prior)) {
      return prior === 'unknown' ? 'skip-unknown' : undefined;
    }
  } else if (!shouldSendOpenedNotice(event.action, already)) {
    return undefined;
  }
  return {
    number: pr.number,
    title: pr.title?.trim() || `PR #${pr.number}`,
    url: pr.html_url,
    author: pr.user?.login,
  };
}

async function hasOpenedNotice(number: number): Promise<boolean | undefined> {
  const labeled = await hasOpenedLabel(number);
  if (labeled === undefined) return undefined;
  if (labeled) return true;
  const commented = await hasOpenedComment(number);
  if (commented === undefined) return undefined;
  if (commented) return true;
  return hasExistingReview(number);
}

async function hasOpenedLabel(number: number): Promise<boolean | undefined> {
  return pagedSome(`/issues/${number}/labels`, (item) =>
    Boolean(item && typeof item === 'object' && (item as { name?: string }).name === OPENED_NOTICE_LABEL),
  );
}

async function hasOpenedComment(number: number): Promise<boolean | undefined> {
  return pagedSome(`/issues/${number}/comments`, (item) => {
    const body = String((item as { body?: string }).body || '');
    return body.includes(OPENED_NOTICE_MARKER) || isReviewSummary(body);
  });
}

async function hasExistingReview(number: number): Promise<boolean | undefined> {
  return pagedSome(`/pulls/${number}/reviews`, (item) =>
    isReviewSummary(String((item as { body?: string }).body || '')),
  );
}

async function pagedSome(path: string, matched: (item: unknown) => boolean): Promise<boolean | undefined> {
  for (let page = 1; page <= 10; page += 1) {
    const payload = await githubJson(`${path}?per_page=100&page=${page}`);
    if (!payload || !Array.isArray(payload)) return undefined;
    if (payload.some(matched)) return true;
    if (payload.length < 100) return false;
  }
  return undefined;
}

async function previousNotifyAttempt(
  number: number,
  headRef: string | undefined,
  createdAt: string | undefined,
): Promise<OpenedNotifyAttempt> {
  const current = process.env.GITHUB_RUN_ID?.trim();
  const branch = headRef?.trim() ? `&branch=${encodeURIComponent(headRef.trim())}` : '';
  const payload = await githubJson(`/actions/workflows/code-review.yml/runs?per_page=20&event=pull_request${branch}`);
  const runs = (payload as { workflow_runs?: unknown[] } | undefined)?.workflow_runs;
  if (!Array.isArray(runs)) return 'unknown';
  const openedAt = createdAt ? Date.parse(createdAt) : Number.NaN;
  const matched = runs.filter((run) => {
    const item = run as {
      id?: number;
      created_at?: string;
      head_branch?: string;
      pull_requests?: { number?: number }[];
    };
    if (current && String(item.id) === current) return false;
    if (Number.isFinite(openedAt) && item.created_at && Date.parse(item.created_at) + 60_000 < openedAt) return false;
    if (item.pull_requests?.some((pr) => pr.number === number)) return true;
    return Boolean(headRef) && item.head_branch === headRef && (item.pull_requests?.length ?? 0) === 0;
  });
  if (matched.length === 0) return 'absent';
  let sawFailure = false;
  let sawGap = false;
  for (const run of matched.slice(0, 8)) {
    const id = (run as { id?: number }).id;
    if (!id) return 'unknown';
    const jobs = await githubJson(`/actions/runs/${id}/jobs?per_page=20`);
    const list = (jobs as { jobs?: unknown[] } | undefined)?.jobs;
    if (!Array.isArray(list)) return 'unknown';
    const step = list
      .flatMap((job) => (job as { steps?: { name?: string; conclusion?: string | null }[] }).steps || [])
      .find((item) => item.name === 'Notify opened PR');
    const conclusion = step?.conclusion;
    if (conclusion === 'success') return 'success';
    if (conclusion === 'skipped') continue;
    if (conclusion === 'failure') sawFailure = true;
    else sawGap = true;
  }
  if (sawFailure) return 'failure';
  if (sawGap) return 'cancelled';
  return 'absent';
}

async function markOpenedNotice(number: number): Promise<boolean> {
  if (await addOpenedLabel(number)) return true;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const commented = await githubJson(`/issues/${number}/comments`, 'POST', {
      body: OPENED_NOTICE_MARKER,
    });
    if (commented || (await hasOpenedComment(number)) === true) return true;
    await wait(200 * (attempt + 1));
  }
  if (await addOpenedLabel(number)) return true;
  return false;
}

async function addOpenedLabel(number: number): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await githubJson('/labels', 'POST', {
      name: OPENED_NOTICE_LABEL,
      color: 'ededed',
      description: '已发送企业微信新 PR 通知',
    });
    const added = await githubJson(`/issues/${number}/labels`, 'POST', { labels: [OPENED_NOTICE_LABEL] });
    if (Array.isArray(added) || (await hasOpenedLabel(number)) === true) return true;
    await wait(200 * (attempt + 1));
  }
  return false;
}

async function githubJson(path: string, method = 'GET', body?: unknown): Promise<unknown> {
  const token = process.env.GITHUB_TOKEN?.trim();
  const repo = process.env.GITHUB_REPOSITORY?.trim();
  if (!token || !repo) return undefined;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
        method,
        headers: {
          accept: 'application/vnd.github+json',
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.ok) return res.json().catch(() => ({}));
      if (res.status === 422 && method === 'POST' && path === '/labels') return {};
      if (res.status >= 500 || res.status === 429 || res.status === 403) {
        await wait(200 * (attempt + 1));
        continue;
      }
      return undefined;
    } catch {
      await wait(200 * (attempt + 1));
    }
  }
  return undefined;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function repoRoot(cwd: string): Promise<string> {
  const result = await runCmd('git', ['rev-parse', '--show-toplevel'], cwd);
  if (result.code !== 0) throw new Error('当前目录不是 git 仓库');
  return result.stdout.trim();
}
