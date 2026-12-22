import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { runCmd } from './cmd.js';
import { loadConfig } from './config.js';
import { getEngine } from './engines/index.js';
import { detectForge, getForge } from './forges/index.js';
import { collectDiff, resolveBase } from './git.js';
import { sendWecomCard, sendWecomMarkdown } from './notify/wecom.js';
import { renderMarkdown, renderWecomCard, renderWecomMention } from './report.js';
import { runRulePacks } from './rules/index.js';
import type { Finding, ReviewLinks, ReviewReport, ReviewTrigger } from './types.js';

export interface ReviewOptions {
  readonly cwd: string;
  readonly base?: string;
  readonly engine?: string;
  readonly notify?: boolean;
  readonly publish?: boolean;
}

export async function runReview(
  options: ReviewOptions,
): Promise<{ report: ReviewReport; markdown: string; notes: string[] }> {
  const root = await repoRoot(options.cwd);
  const config = await loadConfig(root);
  const engineId = options.engine ?? config.engine;
  const base = await resolveBase(root, options.base);
  const forgeId = detectForge();
  const includeWorktree = forgeId === 'local';
  const diff = await collectDiff(root, base, config.ignore, includeWorktree);
  const ruleFindings = await runRulePacks(root, config.rules, diff.files, diff.patch);
  const engine = getEngine(engineId);
  const engineResult = await engine.review({ cwd: root, diff, ruleFindings });
  const report: ReviewReport = {
    repo: process.env.GITHUB_REPOSITORY || process.env.GITEE_REPO || basename(root),
    base: diff.base,
    head: diff.head,
    engine: engine.id,
    findings: await attachSnippets(root, [
      ...ruleFindings,
      ...(await currentEngineFindings(root, engineResult.findings)),
    ]),
    skippedEngineReason: engineResult.skippedReason,
    links: await reviewLinks(root),
  };
  const markdown = renderMarkdown(report);
  const notes: string[] = [];
  const shouldPublish = options.publish ?? config.publish;
  const shouldNotify = options.notify ?? config.notify;
  if (shouldPublish) notes.push(await getForge(forgeId).publish(report, markdown));
  if (shouldNotify) {
    const webhook = process.env.WECOM_WEBHOOK_URL?.trim();
    if (!webhook) notes.push('未设置 WECOM_WEBHOOK_URL，跳过企业微信通知');
    else {
      const card = renderWecomCard(report);
      if (!card) notes.push('当前不是 Pull Request，跳过企业微信通知');
      else {
        notes.push(await sendWecomCard(webhook, card));
        const mention = renderWecomMention(report);
        if (mention) notes.push(await sendWecomMarkdown(webhook, mention));
      }
    }
  }
  return { report, markdown, notes };
}

async function reviewLinks(root: string): Promise<ReviewLinks> {
  const subject = await runCmd('git', ['log', '-1', '--format=%s'], root);
  const server = process.env.GITHUB_SERVER_URL?.replace(/\/$/, '');
  const repo = process.env.GITHUB_REPOSITORY;
  const runId = process.env.GITHUB_RUN_ID;
  const pipelineUrl = server && repo && runId ? `${server}/${repo}/actions/runs/${runId}` : undefined;
  let pageUrl: string | undefined;
  let number = process.env.GITHUB_PR_NUMBER ? Number(process.env.GITHUB_PR_NUMBER) : undefined;
  let title = subject.code === 0 ? subject.stdout.trim() : undefined;
  let author: string | undefined;
  let trigger: ReviewTrigger | undefined;
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (eventPath) {
    try {
      const event = JSON.parse(await readFile(eventPath, 'utf8')) as {
        action?: string;
        pull_request?: { html_url?: string; number?: number; title?: string; user?: { login?: string } };
        issue?: { number?: number; html_url?: string; pull_request?: unknown };
        number?: number;
        head_commit?: { url?: string };
      };
      trigger = reviewTrigger(event.action);
      pageUrl =
        event.pull_request?.html_url ||
        (event.issue?.pull_request ? event.issue.html_url : undefined) ||
        event.head_commit?.url;
      number =
        event.pull_request?.number ||
        (event.issue?.pull_request ? event.issue.number : undefined) ||
        event.number ||
        number;
      title = event.pull_request?.title?.trim() || title;
      author = event.pull_request?.user?.login;
    } catch {
      pageUrl = undefined;
    }
  }
  if (!pageUrl && server && repo && number) {
    pageUrl = `${server}/${repo}/pull/${number}`;
  }
  if (!pageUrl && server && repo && process.env.GITHUB_SHA) {
    pageUrl = `${server}/${repo}/commit/${process.env.GITHUB_SHA}`;
  }
  if (!number) {
    const matched = /\/pull\/(\d+)/.exec(pageUrl || '');
    if (matched) number = Number(matched[1]);
  }
  if (number && !author) {
    const pull = await readPullRequest(number);
    title = pull?.title?.trim() || title;
    author = pull?.author || author;
    pageUrl = pull?.pageUrl || pageUrl;
  }
  return {
    title,
    pageUrl,
    pipelineUrl,
    logUrl: pipelineUrl,
    number: number && number > 0 ? number : undefined,
    author,
    trigger,
  };
}

function reviewTrigger(action: string | undefined): ReviewTrigger | undefined {
  const name = process.env.GITHUB_EVENT_NAME;
  if (name === 'issue_comment' || name === 'workflow_dispatch') return 'refresh';
  if (action === 'opened') return 'opened';
  if (action === 'synchronize' || action === 'reopened' || action === 'labeled') return 'updated';
  return undefined;
}

async function readPullRequest(
  number: number,
): Promise<{ title?: string; author?: string; pageUrl?: string } | undefined> {
  const token = process.env.GITHUB_TOKEN?.trim();
  const repo = process.env.GITHUB_REPOSITORY?.trim();
  if (!token || !repo) return undefined;
  const res = await fetch(`https://api.github.com/repos/${repo}/pulls/${number}`, {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) return undefined;
  const pull = (await res.json()) as { title?: string; html_url?: string; user?: { login?: string } };
  return { title: pull.title, author: pull.user?.login, pageUrl: pull.html_url };
}

function maskSnippet(text: string): string {
  return text
    .trim()
    .slice(0, 200)
    .replace(/AKIA[0-9A-Z]{16}/g, 'AKIA****************')
    .replace(/((?:api[_-]?key|secret|token|password)\s*[:=]\s*['"])[^'"]+/gi, '$1***')
    .replace(/(qyapi\.weixin\.qq\.com\/cgi-bin\/webhook\/send\?key=)[0-9a-fA-F-]+/g, '$1***');
}

async function currentEngineFindings(root: string, findings: readonly Finding[]): Promise<Finding[]> {
  const out: Finding[] = [];
  for (const item of findings) {
    if (!item.file) {
      out.push(item);
      continue;
    }
    const ignored = await runCmd('git', ['check-ignore', '-q', item.file], root);
    if (ignored.code === 0) continue;
    try {
      await readFile(join(root, item.file), 'utf8');
      out.push(item);
    } catch {
      // 当前树里已经没有这个文件，不再把它当成未修复问题。
    }
  }
  return out;
}

async function attachSnippets(root: string, findings: readonly Finding[]): Promise<Finding[]> {
  const cache = new Map<string, string[]>();
  const out: Finding[] = [];
  for (const item of findings) {
    if (!item.file || item.line <= 0) {
      out.push(item);
      continue;
    }
    let lines = cache.get(item.file);
    if (!lines) {
      try {
        lines = (await readFile(join(root, item.file), 'utf8')).split('\n');
      } catch {
        lines = [];
      }
      cache.set(item.file, lines);
    }
    const source = lines[item.line - 1];
    out.push(source ? { ...item, snippet: maskSnippet(source) } : item);
  }
  return out;
}

async function repoRoot(cwd: string): Promise<string> {
  const result = await runCmd('git', ['rev-parse', '--show-toplevel'], cwd);
  if (result.code !== 0) throw new Error('当前目录不是 git 仓库');
  return result.stdout.trim();
}
