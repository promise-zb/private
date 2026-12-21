import { readFile } from 'node:fs/promises';
import type { Forge } from './types.js';

async function pullNumber(): Promise<number | undefined> {
  if (process.env.GITHUB_PR_NUMBER) return Number(process.env.GITHUB_PR_NUMBER);
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) return undefined;
  const event = JSON.parse(await readFile(eventPath, 'utf8')) as { pull_request?: { number?: number } };
  return event.pull_request?.number;
}

export const githubForge: Forge = {
  id: 'github',
  async publish(_report, markdown) {
    const token = process.env.GITHUB_TOKEN?.trim();
    const repo = process.env.GITHUB_REPOSITORY?.trim();
    const number = await pullNumber();
    if (!token || !repo) return '缺少 GITHUB_TOKEN 或 GITHUB_REPOSITORY，跳过 PR 评论';
    if (!number) return '当前不是 Pull Request，跳过评论；结果仍会发到企业微信（若已配置）';
    const res = await fetch(`https://api.github.com/repos/${repo}/issues/${number}/comments`, {
      method: 'POST',
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ body: markdown }),
    });
    if (!res.ok) return `GitHub 评论失败：HTTP ${res.status}`;
    return `已评论 GitHub PR #${number}`;
  },
};
