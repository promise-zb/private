import type { Finding, ReviewReport, Severity } from './types.js';

const order = { P1: 0, P2: 1, P3: 2 };
const groups: { readonly severity: Severity; readonly heading: string }[] = [
  { severity: 'P1', heading: 'P1（请优先处理）' },
  { severity: 'P2', heading: 'P2（应当处理）' },
  { severity: 'P3', heading: 'P3（备注，不阻塞）' },
];

export function sortFindings(findings: readonly Finding[]): Finding[] {
  return [...findings].sort((a, b) => order[a.severity] - order[b.severity]);
}

export function countSeverity(findings: readonly Finding[], severity: Severity): number {
  return findings.filter((item) => item.severity === severity).length;
}

export function needsAction(findings: readonly Finding[]): boolean {
  return findings.some((item) => item.severity === 'P1' || item.severity === 'P2');
}

export function reviewBlockingMessages(notes: readonly string[], findings: readonly Finding[]): string[] {
  const messages: string[] = [];
  if (notes.some((note) => note.startsWith('PUBLISH_FAILED'))) {
    messages.push('审查卡片没有写回成功，复检通过前不得合并');
  }
  if (needsAction(findings)) {
    messages.push('存在未处理的 P1/P2，复检通过前不得合并');
  }
  if (notes.some((note) => note.startsWith('企业微信通知失败'))) {
    messages.push('审查结果未能发到企业微信');
  }
  return messages;
}

export const CARD_MARKER = 'code-review-card';

export function cardFindings(findings: readonly Finding[]): Finding[] {
  return sortFindings(findings);
}

export function findingKey(item: Finding): string {
  return encodeURIComponent([item.ruleId, item.file, String(item.line), item.title].join('\n'));
}

export function parseCardKey(body: string): string | undefined {
  const matched = new RegExp(`<!--\\s*${CARD_MARKER}:([^\\s>]+)\\s*-->`).exec(body);
  return matched?.[1];
}

export function isReviewSummary(body: string): boolean {
  return body.startsWith('## Code Review') || body.startsWith('核准');
}

function location(item: Finding): string {
  if (!item.file) return '仓库级';
  return item.line ? `${item.file}:${item.line}` : item.file;
}

function inline(text: string): string {
  return text.replaceAll('`', "'").replace(/\s+/g, ' ').trim();
}

function escapeWecomMarkdownInline(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/</g, '＜')
    .replace(/([\[\]`*])/g, '\\$1');
}

function countsLine(findings: readonly Finding[]): string {
  return `P1:${countSeverity(findings, 'P1')}，P2:${countSeverity(findings, 'P2')}，P3:${countSeverity(findings, 'P3')}`;
}

function verdict(findings: readonly Finding[]): string {
  if (findings.length === 0) return '**结论：未发现问题**';
  if (needsAction(findings)) return `**结论：请处理**（${countsLine(findings)}）`;
  return `**结论：有备注**（${countsLine(findings)}，不阻塞）`;
}

const DISPLAY_WIDTH = 72;

function charWidth(ch: string): number {
  return /[\u1100-\u115f\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/.test(
    ch,
  )
    ? 2
    : 1;
}

function wrapLine(line: string, width: number): string[] {
  const chars = [...line];
  const lines: string[] = [];
  let start = 0;
  while (start < chars.length) {
    let used = 0;
    let end = start;
    let breakAt = -1;
    while (end < chars.length && used + charWidth(chars[end]!) <= width) {
      used += charWidth(chars[end]!);
      end += 1;
      if (/[\s；，。、,;]/.test(chars[end - 1]!)) breakAt = end;
    }
    if (end >= chars.length) {
      lines.push(chars.slice(start).join(''));
      break;
    }
    const cut = breakAt > start ? breakAt : end;
    lines.push(chars.slice(start, cut).join('').trimEnd());
    start = cut;
    while (chars[start] === ' ') start += 1;
  }
  return lines;
}

export function wrapDisplay(text: string, width = DISPLAY_WIDTH): string {
  return text
    .split('\n')
    .flatMap((line) => wrapLine(line, width))
    .join('\n');
}

function isProse(text: string): boolean {
  return /[\u3400-\u9fff]/.test(text);
}

function renderQuoted(text: string, prose: boolean): string[] {
  const shown = wrapDisplay(text);
  if (prose) return [shown];
  return ['```', shown, '```'];
}

export function findingChange(item: Finding): string {
  return inline(item.snippet || '').slice(0, 180);
}

export function findingFix(item: Finding): string {
  return (item.suggestion || '').trim();
}

function findingLabel(item: Finding): string {
  return item.severity === 'P3' ? `nit: ${item.title}` : `${item.severity}: ${item.title}`;
}

export function renderFindingComment(item: Finding): string {
  const change = findingChange(item);
  const fix = findingFix(item);
  const lines = [`**${findingLabel(item)}**`];
  if (!item.file) lines.push('', `\`${location(item)}\``);
  if (item.detail && item.detail !== item.snippet) lines.push('', item.detail.slice(0, 1500));
  if (change) lines.push('', '当前改动：', ...renderQuoted(change, false));
  if (fix) lines.push('', '建议改为：', ...renderQuoted(fix, isProse(fix) || !/[;{}=()]/.test(fix)));
  lines.push('', '处理后请 resolve 这张卡片。', '', `<!-- ${CARD_MARKER}:${findingKey(item)} -->`);
  return lines.join('\n');
}

function renderFindingBlock(item: Finding): string[] {
  const lines = [`#### [${item.severity}] ${item.title}`, `\`${location(item)}\` · ${item.ruleId}`];
  if (item.detail && item.detail !== item.snippet) lines.push('', item.detail.slice(0, 1500));
  const change = findingChange(item);
  if (change) lines.push('', '当前改动：', ...renderQuoted(change, false));
  const fix = findingFix(item);
  if (fix) lines.push('', '建议改为：', ...renderQuoted(fix, isProse(fix) || !/[;{}=()]/.test(fix)));
  lines.push('');
  return lines;
}

function renderHeader(report: ReviewReport, findings: readonly Finding[]): string[] {
  const links = report.links;
  const lines = [
    `## Code Review`,
    '',
    verdict(findings),
    '',
    `- 仓库：\`${report.repo}\``,
    links?.title ? `- 提交：${links.title}` : '',
    `- 范围：\`${report.base}\` → \`${report.head}\``,
    `- 引擎：\`${report.engine}\``,
    `- 问题数：${findings.length}`,
    findings.length ? `- 分级：${countsLine(findings)}` : '',
    links?.pipelineUrl ? `- Pipeline：${links.pipelineUrl}` : '',
    links?.logUrl ? `- JOB 日志：${links.logUrl}` : '',
    links?.pageUrl ? `- 变更：${links.pageUrl}` : '',
  ].filter((line) => line !== '');
  if (report.skippedEngineReason) lines.push(`- 引擎说明：${report.skippedEngineReason}`);
  return lines;
}

export function renderSummary(report: ReviewReport): string {
  const findings = sortFindings(report.findings);
  const lines = renderHeader(report, findings);
  lines.push('');
  if (findings.length === 0) {
    lines.push('未发现需要报告的问题。全部审查卡片 resolve 且复审通过后，将由核准人核准。');
    return lines.join('\n');
  }
  lines.push(
    '每条问题单独成卡。P1、P2、P3 都可以 resolve。全部 resolve 且复审通过后才会核准。',
    '',
    '需要强制复检时，在这条 PR 评论 `刷新审查`。',
  );
  return lines.join('\n');
}

export function renderApproval(report: ReviewReport): string {
  const findings = sortFindings(report.findings);
  const lines = ['核准', '', '复审通过，审查评论均已处理。', '', ...renderHeader(report, findings)];
  return lines.join('\n');
}

export function renderMarkdown(report: ReviewReport): string {
  const findings = sortFindings(report.findings);
  const lines = renderHeader(report, findings);
  lines.push('');
  if (findings.length === 0) {
    lines.push('未发现需要报告的问题。');
    return lines.join('\n');
  }
  for (const group of groups) {
    const items = findings.filter((item) => item.severity === group.severity);
    if (items.length === 0) continue;
    lines.push(`### ${group.heading}`, '');
    for (const item of items) lines.push(...renderFindingBlock(item));
  }
  return lines.join('\n').trim() + '\n';
}

function wecomNotice(input: {
  readonly number: number;
  readonly url: string;
  readonly status: string;
  readonly title: string;
  readonly author?: string;
  readonly extra?: string;
  readonly counts?: string;
  readonly tone: 'warn' | 'ok';
}): string {
  const color = input.tone === 'ok' ? 'info' : 'warning';
  const user = wecomUser(input.author);
  const mention = user ? `<@${user.userid}>` : input.author ? `@${input.author}` : '';
  const title = (input.title || `PR #${input.number}`).replace(/\s+/g, ' ').trim() || `PR #${input.number}`;
  const safeTitle = escapeWecomMarkdownInline(title);
  if (input.tone === 'ok') {
    const lines = [`## <font color="${color}">${input.status}</font>`, ''];
    const head = [mention, `[!${input.number}](${input.url})`, safeTitle].filter(Boolean).join(' ');
    lines.push(head);
    if (input.extra) {
      lines.push(...input.extra.split('\n').map((line) => `> ${escapeWecomMarkdownInline(line)}`));
    }
    return lines.join('\n');
  }
  const quoted = [input.counts, title, input.extra]
    .filter((line): line is string => Boolean(line))
    .flatMap((text) => text.split('\n').map((line) => `> ${escapeWecomMarkdownInline(line)}`));
  const lines = [
    `## **PR** [!${input.number}](${input.url}) <font color="${color}">${input.status}</font>`,
    '',
    ...quoted,
  ];
  if (mention) lines.push('', mention);
  return lines.join('\n');
}

export function pullRequestNumber(report: ReviewReport): number | undefined {
  if (report.links?.number && report.links.number > 0) return report.links.number;
  const matched = /\/pull\/(\d+)/.exec(report.links?.pageUrl || '');
  return matched ? Number(matched[1]) : undefined;
}

const WECOM_BY_GITHUB: Record<string, { readonly userid: string; readonly name: string }> = {
  'promise-zb': { userid: 'Promise', name: 'Promise' },
};

export function wecomUser(githubLogin: string | undefined): { userid: string; name: string } | undefined {
  if (!githubLogin) return undefined;
  return WECOM_BY_GITHUB[githubLogin];
}

function wecomReviewState(report: ReviewReport): 'action' | 'cards' | 'merge' | undefined {
  if (!pullRequestNumber(report) || !report.links?.pageUrl) return undefined;
  if (needsAction(report.findings)) return 'action';
  if (process.env.REVIEW_WECOM_STATE === 'cards' || report.findings.length > 0) return 'cards';
  return 'merge';
}

function wecomReviewStatus(report: ReviewReport): string | undefined {
  const state = wecomReviewState(report);
  if (!state) return undefined;
  const trigger = report.links?.trigger;
  if (state === 'merge') return trigger === 'opened' ? 'PR 已通过评审' : 'PR 复检通过，可以合并';
  if (state === 'cards') return '完成一轮评审，请先处理审查卡片';
  if (trigger === 'opened') return 'PR 已评论，请处理';
  if (trigger === 'refresh') return '已刷新审查 · 请再次处理';
  return trigger === 'updated' ? 'PR 已更新 · 请再次处理' : 'PR 已评论，请处理';
}

export function renderWecom(report: ReviewReport): string | undefined {
  const number = pullRequestNumber(report);
  const url = report.links?.pageUrl;
  const status = wecomReviewStatus(report);
  if (!number || !url || !status) return undefined;
  return wecomNotice({
    number,
    url,
    status,
    title: report.links?.title?.trim() || `PR #${number}`,
    author: report.links?.author,
    counts: countsLine(report.findings),
    tone: wecomReviewState(report) === 'merge' ? 'ok' : 'warn',
  });
}

export interface OpenedPullRequest {
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly author?: string;
}

export function renderOpenedWecom(pr: OpenedPullRequest): string {
  return wecomNotice({
    number: pr.number,
    url: pr.url,
    status: '新 PR · 请及时处理',
    title: pr.title,
    author: pr.author,
    tone: 'warn',
  });
}

export interface MergedPullRequest {
  readonly repo: string;
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly base: string;
  readonly head: string;
  readonly mergedBy?: string;
}

export function renderMergedWecom(pr: MergedPullRequest): string {
  return wecomNotice({
    number: pr.number,
    url: pr.url,
    status: 'PR 已合并',
    title: pr.title,
    author: pr.mergedBy,
    extra: `${pr.head} → ${pr.base}`,
    tone: 'ok',
  });
}
