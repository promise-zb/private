import { resolve } from 'node:path';
import { loadLocalEnv } from './env.js';
import { notifyMergedPullRequest } from './notify/merged.js';
import { notifyOpenedPullRequest } from './notify/opened.js';
import { needsAction } from './report.js';
import { runReview } from './review.js';

function readFlag(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  if (index < 0) return undefined;
  return args[index + 1];
}

function hasFlag(args: string[], name: string): boolean {
  return args.includes(name);
}

async function main(): Promise<void> {
  await loadLocalEnv();
  const args = process.argv.slice(2);
  if (args.includes('-h') || args.includes('--help')) {
    console.log(`用法: pnpm review -- [--base <ref>] [--engine cursor|none|workbuddy] [--no-notify] [--no-publish] [--notify-opened] [--notify-merged] [--cwd <dir>]

环境变量：
  CURSOR_API_KEY         Grok Build SDK 用户 API key
  WECOM_WEBHOOK_URL      企业微信群机器人
  GITHUB_TOKEN           GitHub PR 评论和核准
  GITEE_TOKEN            Gitee PR 评论

详细说明见 utils/code-review/README.md
`);
    return;
  }
  const cwd = resolve(readFlag(args, '--cwd') ?? process.env.INIT_CWD ?? process.cwd());
  if (hasFlag(args, '--notify-opened') && hasFlag(args, '--notify-merged')) {
    console.error('--notify-opened 与 --notify-merged 不能同时使用');
    process.exit(1);
  }
  if (hasFlag(args, '--notify-opened') || hasFlag(args, '--notify-merged')) {
    if (hasFlag(args, '--no-notify')) {
      console.error('已跳过企业微信通知');
      return;
    }
    const notes = hasFlag(args, '--notify-opened')
      ? await notifyOpenedPullRequest(cwd)
      : await notifyMergedPullRequest(cwd);
    for (const note of notes) console.error(note);
    if (notes.some((note) => note.startsWith('企业微信通知失败'))) process.exit(1);
    return;
  }
  const { report, markdown, notes } = await runReview({
    cwd,
    base: readFlag(args, '--base'),
    engine: readFlag(args, '--engine'),
    notify: hasFlag(args, '--no-notify') ? false : undefined,
    publish: hasFlag(args, '--no-publish') ? false : undefined,
  });
  console.log(markdown);
  for (const note of notes) console.error(note);
  if (notes.some((note) => note.startsWith('企业微信通知失败'))) {
    console.error('审查结果未能发到企业微信');
    process.exit(1);
  }
  if (notes.some((note) => note.startsWith('PUBLISH_FAILED'))) {
    console.error('审查卡片没有写回成功，复检通过前不得合并');
    process.exit(1);
  }
  if (needsAction(report.findings)) {
    console.error('存在未处理的 P1/P2，复检通过前不得合并');
    process.exit(1);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
