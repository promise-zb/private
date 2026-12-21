import { readFile } from 'node:fs/promises';
import { inlineFindings, needsAction, renderFindingComment } from '../report.js';
import type { Forge } from './types.js';

async function pullNumber(): Promise<number | undefined> {
  if (process.env.GITHUB_PR_NUMBER) return Number(process.env.GITHUB_PR_NUMBER);
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) return undefined;
  const event = JSON.parse(await readFile(eventPath, 'utf8')) as { pull_request?: { number?: number } };
  return event.pull_request?.number;
}

async function githubJson(url: string, token: string, method: string, body?: unknown): Promise<Response> {
  return fetch(url, {
    method,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function dismissPreviousRequests(repo: string, number: number, token: string): Promise<void> {
  const res = await githubJson(`https://api.github.com/repos/${repo}/pulls/${number}/reviews`, token, 'GET');
  if (!res.ok) return;
  const reviews = (await res.json()) as { id?: number; state?: string; user?: { login?: string } }[];
  for (const review of reviews) {
    if (review.state !== 'CHANGES_REQUESTED' || review.user?.login !== 'github-actions[bot]' || !review.id) continue;
    await githubJson(
      `https://api.github.com/repos/${repo}/pulls/${number}/reviews/${review.id}/dismissals`,
      token,
      'PUT',
      {
        message: '已开始新一轮审查',
        event: 'DISMISS',
      },
    );
  }
}

export const githubForge: Forge = {
  id: 'github',
  async publish(report, markdown) {
    const token = process.env.GITHUB_TOKEN?.trim();
    const repo = process.env.GITHUB_REPOSITORY?.trim();
    const number = await pullNumber();
    if (!token || !repo) return '缺少 GITHUB_TOKEN 或 GITHUB_REPOSITORY，跳过 PR 评论';
    if (!number) return '当前不是 Pull Request，跳过评论；结果仍会发到企业微信（若已配置）';
    const comments = inlineFindings(report.findings)
      .slice(0, 20)
      .map((item) => ({ path: item.file, line: item.line, side: 'RIGHT', body: renderFindingComment(item) }));
    const sha = process.env.GITHUB_SHA?.trim();
    const event = needsAction(report.findings) ? 'REQUEST_CHANGES' : 'COMMENT';
    if (sha) {
      await dismissPreviousRequests(repo, number, token);
      const review = await githubJson(`https://api.github.com/repos/${repo}/pulls/${number}/reviews`, token, 'POST', {
        commit_id: sha,
        body: markdown,
        event,
        comments,
      });
      if (review.ok) {
        return needsAction(report.findings)
          ? `已在 GitHub PR #${number} 请求修改；P1/P2 未复检通过前不得合并`
          : `已评论 GitHub PR #${number}，本次复检通过`;
      }
    }
    const res = await githubJson(`https://api.github.com/repos/${repo}/issues/${number}/comments`, token, 'POST', {
      body: markdown,
    });
    if (!res.ok) return `GitHub 评论失败：HTTP ${res.status}`;
    return `已评论 GitHub PR #${number}`;
  },
};
