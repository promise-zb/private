import { readFile } from 'node:fs/promises';
import { renderFindingComment } from '../report.js';
import type { Forge } from './types.js';

async function pullNumber(): Promise<number | undefined> {
  if (process.env.GITHUB_PR_NUMBER) return Number(process.env.GITHUB_PR_NUMBER);
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) return undefined;
  const event = JSON.parse(await readFile(eventPath, 'utf8')) as { pull_request?: { number?: number } };
  return event.pull_request?.number;
}

async function postJson(url: string, token: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: 'POST',
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

export const githubForge: Forge = {
  id: 'github',
  async publish(report, markdown) {
    const token = process.env.GITHUB_TOKEN?.trim();
    const repo = process.env.GITHUB_REPOSITORY?.trim();
    const number = await pullNumber();
    if (!token || !repo) return '缺少 GITHUB_TOKEN 或 GITHUB_REPOSITORY，跳过 PR 评论';
    if (!number) return '当前不是 Pull Request，跳过评论；结果仍会发到企业微信（若已配置）';
    const comments = report.findings
      .filter((item) => item.file && item.line > 0)
      .slice(0, 20)
      .map((item) => ({ path: item.file, line: item.line, side: 'RIGHT', body: renderFindingComment(item) }));
    const sha = process.env.GITHUB_SHA?.trim();
    if (sha && comments.length > 0) {
      const review = await postJson(`https://api.github.com/repos/${repo}/pulls/${number}/reviews`, token, {
        commit_id: sha,
        body: markdown,
        event: 'COMMENT',
        comments,
      });
      if (review.ok) return `已在 GitHub PR #${number} 的对应行留下 ${comments.length} 条修改建议`;
    }
    const res = await postJson(`https://api.github.com/repos/${repo}/issues/${number}/comments`, token, {
      body: markdown,
    });
    if (!res.ok) return `GitHub 评论失败：HTTP ${res.status}`;
    return `已评论 GitHub PR #${number}`;
  },
};
