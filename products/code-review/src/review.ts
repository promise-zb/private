import { basename } from 'node:path';
import { runCmd } from './cmd.js';
import { loadConfig } from './config.js';
import { getEngine } from './engines/index.js';
import { detectForge, getForge } from './forges/index.js';
import { collectDiff, resolveBase } from './git.js';
import { sendWecomMarkdown } from './notify/wecom.js';
import { renderMarkdown, renderWecom } from './report.js';
import { runRulePacks } from './rules/index.js';
import type { ReviewReport } from './types.js';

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
    findings: [...ruleFindings, ...engineResult.findings],
    skippedEngineReason: engineResult.skippedReason,
  };
  const markdown = renderMarkdown(report);
  const notes: string[] = [];
  const shouldPublish = options.publish ?? config.publish;
  const shouldNotify = options.notify ?? config.notify;
  if (shouldPublish) notes.push(await getForge(forgeId).publish(report, markdown));
  if (shouldNotify) {
    const webhook = process.env.WECOM_WEBHOOK_URL?.trim();
    notes.push(
      webhook ? await sendWecomMarkdown(webhook, renderWecom(report)) : '未设置 WECOM_WEBHOOK_URL，跳过企业微信通知',
    );
  }
  return { report, markdown, notes };
}

async function repoRoot(cwd: string): Promise<string> {
  const result = await runCmd('git', ['rev-parse', '--show-toplevel'], cwd);
  if (result.code !== 0) throw new Error('当前目录不是 git 仓库');
  return result.stdout.trim();
}
