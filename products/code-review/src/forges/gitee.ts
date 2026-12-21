import type { Forge } from './types.js';

export const giteeForge: Forge = {
  id: 'gitee',
  async publish(_report, markdown) {
    const token = process.env.GITEE_TOKEN?.trim();
    const owner = process.env.GITEE_OWNER?.trim();
    const repo = process.env.GITEE_REPO?.trim();
    const number = process.env.GITEE_PR_NUMBER?.trim();
    if (!token || !owner || !repo || !number) {
      return '缺少 GITEE_TOKEN / GITEE_OWNER / GITEE_REPO / GITEE_PR_NUMBER，跳过 Gitee 评论';
    }
    const url = `https://gitee.com/api/v5/repos/${owner}/${repo}/pulls/${number}/comments?access_token=${encodeURIComponent(token)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ body: markdown }),
    });
    if (!res.ok) return `Gitee 评论失败：HTTP ${res.status}`;
    return `已评论 Gitee PR !${number}`;
  },
};
