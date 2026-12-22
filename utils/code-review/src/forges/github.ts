import { readFile } from 'node:fs/promises';
import {
  isReviewSummary,
  needsAction,
  parseCardKey,
  findingKey,
  renderApproval,
  renderFindingComment,
  renderSummary,
} from '../report.js';
import type { Finding, ReviewReport } from '../types.js';
import {
  canApprove,
  commentTarget,
  FIXED_REPLY,
  pendingCards,
  staleThreads,
  type ReviewCommentPayload,
  type ReviewThread,
} from './github-cards.js';
import type { Forge } from './types.js';

const BOT_LOGINS = new Set(['github-actions[bot]', 'code-bot[bot]']);

async function pullNumber(): Promise<number | undefined> {
  if (process.env.GITHUB_PR_NUMBER) return Number(process.env.GITHUB_PR_NUMBER);
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) return undefined;
  const event = JSON.parse(await readFile(eventPath, 'utf8')) as {
    pull_request?: { number?: number };
    issue?: { number?: number; pull_request?: unknown };
  };
  if (event.pull_request?.number) return event.pull_request.number;
  if (event.issue?.pull_request && event.issue.number) return event.issue.number;
  return undefined;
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

async function githubGraphql<T>(
  token: string,
  query: string,
  variables: Record<string, unknown>,
): Promise<T | undefined> {
  const res = await githubJson('https://api.github.com/graphql', token, 'POST', { query, variables });
  if (!res.ok) return undefined;
  const payload = (await res.json()) as { data?: T; errors?: unknown };
  if (payload.errors || !payload.data) {
    console.error('GitHub GraphQL 失败', payload.errors ?? res.status);
    return undefined;
  }
  return payload.data;
}

function isOurBot(login: string | undefined, body?: string): boolean {
  if (!login) return false;
  if (BOT_LOGINS.has(login)) return true;
  const extra = process.env.CODE_BOT_LOGIN?.trim();
  if (extra && login === extra) return true;
  return Boolean(body && login.endsWith('[bot]') && isReviewSummary(body));
}

async function dismissPreviousReviews(repo: string, number: number, token: string): Promise<void> {
  const res = await githubJson(`https://api.github.com/repos/${repo}/pulls/${number}/reviews`, token, 'GET');
  if (!res.ok) return;
  const reviews = (await res.json()) as { id?: number; state?: string; body?: string; user?: { login?: string } }[];
  for (const review of reviews) {
    if (!review.id || !isOurBot(review.user?.login, review.body)) continue;
    if (review.state !== 'CHANGES_REQUESTED' && review.state !== 'APPROVED') continue;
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

async function alreadyApproved(repo: string, number: number, token: string, sha: string): Promise<boolean> {
  const res = await githubJson(`https://api.github.com/repos/${repo}/pulls/${number}/reviews`, token, 'GET');
  if (!res.ok) return false;
  const reviews = (await res.json()) as {
    state?: string;
    body?: string;
    commit_id?: string;
    user?: { login?: string };
  }[];
  return reviews.some(
    (review) =>
      review.state === 'APPROVED' &&
      isOurBot(review.user?.login, review.body) &&
      review.commit_id === sha &&
      Boolean(review.body?.startsWith('核准')),
  );
}

async function pullHeadSha(repo: string, number: number, token: string): Promise<string | undefined> {
  const fromEnv = process.env.GITHUB_PR_HEAD_SHA?.trim();
  if (fromEnv) return fromEnv;
  const res = await githubJson(`https://api.github.com/repos/${repo}/pulls/${number}`, token, 'GET');
  if (!res.ok) return process.env.GITHUB_SHA?.trim();
  const pull = (await res.json()) as { head?: { sha?: string } };
  return pull.head?.sha || process.env.GITHUB_SHA?.trim();
}

async function fallbackPath(repo: string, number: number, token: string): Promise<string> {
  const res = await githubJson(`https://api.github.com/repos/${repo}/pulls/${number}/files?per_page=1`, token, 'GET');
  if (!res.ok) return '';
  const files = (await res.json()) as { filename?: string }[];
  return files[0]?.filename || '';
}

async function listThreads(repo: string, number: number, token: string): Promise<ReviewThread[]> {
  const [owner, name] = repo.split('/');
  if (!owner || !name) return [];
  const threads: ReviewThread[] = [];
  let cursor: string | undefined;
  for (;;) {
    const data = await githubGraphql<{
      repository?: {
        pullRequest?: {
          reviewThreads?: {
            pageInfo?: { hasNextPage?: boolean; endCursor?: string };
            nodes?: {
              id?: string;
              isResolved?: boolean;
              comments?: { nodes?: { databaseId?: number; body?: string }[] };
            }[];
          };
        };
      };
    }>(
      token,
      `query($owner: String!, $name: String!, $number: Int!, $cursor: String) {
        repository(owner: $owner, name: $name) {
          pullRequest(number: $number) {
            reviewThreads(first: 100, after: $cursor) {
              pageInfo { hasNextPage endCursor }
              nodes {
                id
                isResolved
                comments(first: 50) { nodes { databaseId body } }
              }
            }
          }
        }
      }`,
      { owner, name, number, cursor: cursor ?? null },
    );
    const page = data?.repository?.pullRequest?.reviewThreads;
    if (!page) throw new Error('无法列出审查线程');
    for (const node of page.nodes ?? []) {
      const comments = node.comments?.nodes ?? [];
      const key = comments.map((comment) => parseCardKey(comment.body || '')).find(Boolean);
      if (!node.id || !key) continue;
      threads.push({
        id: node.id,
        isResolved: Boolean(node.isResolved),
        key,
        commentId: comments[0]?.databaseId,
        repliedFixed: comments.some((comment) => (comment.body || '').includes(FIXED_REPLY)),
      });
    }
    if (!page.pageInfo?.hasNextPage || !page.pageInfo.endCursor) break;
    cursor = page.pageInfo.endCursor;
  }
  return threads;
}

async function replyFixed(repo: string, number: number, token: string, thread: ReviewThread): Promise<void> {
  if (!thread.commentId || thread.repliedFixed) return;
  const res = await githubJson(
    `https://api.github.com/repos/${repo}/pulls/${number}/comments/${thread.commentId}/replies`,
    token,
    'POST',
    { body: FIXED_REPLY },
  );
  if (!res.ok) console.error(`审查卡片回复失败：HTTP ${res.status}`);
}

async function resolveThread(token: string, id: string): Promise<void> {
  const data = await githubGraphql<{ resolveReviewThread?: { thread?: { isResolved?: boolean } } }>(
    token,
    `mutation($id: ID!) { resolveReviewThread(input: { threadId: $id }) { thread { isResolved } } }`,
    { id },
  );
  if (!data?.resolveReviewThread?.thread?.isResolved) console.error(`审查卡片 resolve 失败：${id}`);
}

async function readThreads(repo: string, number: number, token: string): Promise<ReviewThread[] | undefined> {
  try {
    return await listThreads(repo, number, token);
  } catch {
    return undefined;
  }
}

async function failListThreads(repo: string, number: number, token: string): Promise<string> {
  process.env.REVIEW_WECOM_STATE = 'cards';
  await githubJson(`https://api.github.com/repos/${repo}/issues/${number}/comments`, token, 'POST', {
    body: '无法列出审查线程，审查卡片未能写回。请评论「刷新审查」重试。',
  });
  return 'PUBLISH_FAILED: 无法列出审查线程，请评论「刷新审查」重试';
}

async function closeFixedThreads(
  repo: string,
  number: number,
  token: string,
  threads: readonly ReviewThread[],
): Promise<void> {
  for (const thread of threads) {
    await replyFixed(repo, number, token, thread);
    await resolveThread(token, thread.id);
  }
}

function toComment(item: Finding, fallback: string): ReviewCommentPayload | undefined {
  const target = commentTarget(item, fallback);
  if (!target.path) return undefined;
  return { ...target, body: renderFindingComment(item) };
}

async function postStandaloneComment(
  repo: string,
  number: number,
  token: string,
  sha: string,
  comment: ReviewCommentPayload,
): Promise<boolean> {
  const payload: Record<string, unknown> = {
    body: comment.body,
    commit_id: sha,
    path: comment.path,
  };
  if (comment.subject_type === 'file' || !comment.line) payload.subject_type = 'file';
  else {
    payload.line = comment.line;
    payload.side = 'RIGHT';
  }
  const res = await githubJson(`https://api.github.com/repos/${repo}/pulls/${number}/comments`, token, 'POST', payload);
  if (res.ok) return true;
  if (payload.subject_type === 'file') return false;
  const retry = await githubJson(`https://api.github.com/repos/${repo}/pulls/${number}/comments`, token, 'POST', {
    body: comment.body,
    commit_id: sha,
    path: comment.path,
    subject_type: 'file',
  });
  return retry.ok;
}

async function postReview(
  repo: string,
  number: number,
  token: string,
  sha: string,
  body: string,
  event: 'REQUEST_CHANGES' | 'COMMENT' | 'APPROVE',
  comments: readonly ReviewCommentPayload[],
): Promise<boolean> {
  const review = await githubJson(`https://api.github.com/repos/${repo}/pulls/${number}/reviews`, token, 'POST', {
    commit_id: sha,
    body,
    event,
    comments,
  });
  if (review.ok) return true;
  if (comments.length === 0) return false;
  const summary = await githubJson(`https://api.github.com/repos/${repo}/pulls/${number}/reviews`, token, 'POST', {
    commit_id: sha,
    body,
    event,
  });
  if (!summary.ok) return false;
  for (const comment of comments) {
    if (!(await postStandaloneComment(repo, number, token, sha, comment))) return false;
  }
  return true;
}

export const githubForge: Forge = {
  id: 'github',
  async publish(report: ReviewReport) {
    const token = process.env.GITHUB_TOKEN?.trim();
    const repo = process.env.GITHUB_REPOSITORY?.trim();
    const number = await pullNumber();
    if (!token || !repo) return '缺少 GITHUB_TOKEN 或 GITHUB_REPOSITORY，跳过 PR 评论';
    if (!number) return '当前不是 Pull Request，跳过评论；结果仍会发到企业微信（若已配置）';
    const sha = await pullHeadSha(repo, number, token);
    if (!sha) {
      const res = await githubJson(`https://api.github.com/repos/${repo}/issues/${number}/comments`, token, 'POST', {
        body: renderSummary(report),
      });
      if (!res.ok) return `GitHub 评论失败：HTTP ${res.status}`;
      return `已评论 GitHub PR #${number}`;
    }

    await dismissPreviousReviews(repo, number, token);
    let threads = await readThreads(repo, number, token);
    if (!threads) return failListThreads(repo, number, token);
    await closeFixedThreads(repo, number, token, staleThreads(report.findings, threads));
    threads = await readThreads(repo, number, token);
    if (!threads) return failListThreads(repo, number, token);

    if (canApprove(report.findings, threads)) {
      process.env.REVIEW_WECOM_STATE = 'merge';
      if (await alreadyApproved(repo, number, token, sha)) return `GitHub PR #${number} 已核准`;
      const approved = await postReview(repo, number, token, sha, renderApproval(report), 'APPROVE', []);
      if (approved) return `已核准 GitHub PR #${number}`;
      process.env.REVIEW_WECOM_STATE = 'cards';
      const fallback = await githubJson(
        `https://api.github.com/repos/${repo}/issues/${number}/comments`,
        token,
        'POST',
        {
          body: `${renderApproval(report)}\n\n核准提交失败，请确认仓库已允许 GitHub Actions 批准 Pull Request。`,
        },
      );
      if (!fallback.ok) return `PUBLISH_FAILED: GitHub 核准失败：HTTP ${fallback.status}`;
      return 'PUBLISH_FAILED: GitHub 核准未成功，请确认仓库已允许 GitHub Actions 批准 Pull Request';
    }

    process.env.REVIEW_WECOM_STATE = needsAction(report.findings) ? 'action' : 'cards';
    const fallback = await fallbackPath(repo, number, token);
    const event = needsAction(report.findings) ? 'REQUEST_CHANGES' : 'COMMENT';
    let postedSummary = false;
    for (;;) {
      const pending = pendingCards(report.findings, threads);
      if (pending.length === 0) break;
      const before = new Set(pending.map((item) => findingKey(item)));
      const comments = pending
        .slice(0, 50)
        .map((item) => toComment(item, fallback))
        .filter((item): item is ReviewCommentPayload => Boolean(item));
      const body = postedSummary ? '继续拆出审查卡片。' : renderSummary(report);
      const posted = await postReview(repo, number, token, sha, body, event, comments);
      if (!posted) {
        const res = await githubJson(`https://api.github.com/repos/${repo}/issues/${number}/comments`, token, 'POST', {
          body: renderSummary(report),
        });
        if (!res.ok) return `PUBLISH_FAILED: GitHub 评论失败：HTTP ${res.status}`;
        if (report.findings.length > 0) {
          return 'PUBLISH_FAILED: GitHub 审查卡片创建失败，请评论「刷新审查」重试';
        }
        return `已评论 GitHub PR #${number}`;
      }
      postedSummary = true;
      threads = await readThreads(repo, number, token);
      if (!threads) return failListThreads(repo, number, token);
      const left = pendingCards(report.findings, threads);
      if (left.some((item) => before.has(findingKey(item))) && left.length >= pending.length) {
        return 'PUBLISH_FAILED: GitHub 审查卡片没有全部发出，请评论「刷新审查」重试';
      }
    }
    if (needsAction(report.findings)) {
      return `已在 GitHub PR #${number} 拆出审查卡片；P1/P2 未复检通过前不得合并`;
    }
    threads = await readThreads(repo, number, token);
    if (!threads) return failListThreads(repo, number, token);
    if (report.findings.length === 0 && !canApprove(report.findings, threads)) {
      return 'PUBLISH_FAILED: 仍有未 resolve 的审查卡片，无法核准；请评论「刷新审查」重试';
    }
    return `已在 GitHub PR #${number} 留下审查卡片，待全部 resolve 且复审通过后核准`;
  },
};
