import type { Finding, ReviewLinks, ReviewReport } from './types.js';

const order = { high: 0, medium: 1, low: 2, info: 3 };

export function sortFindings(findings: readonly Finding[]): Finding[] {
  return [...findings].sort((a, b) => order[a.severity] - order[b.severity]);
}

function location(item: Finding): string {
  if (!item.file) return '仓库级';
  return item.line ? `${item.file}:${item.line}` : item.file;
}

function inline(text: string): string {
  return text.replaceAll('`', "'").replace(/\s+/g, ' ').trim();
}

export function findingChange(item: Finding): string {
  return inline(item.snippet || '').slice(0, 180);
}

export function findingFix(item: Finding): string {
  return (item.suggestion || '').trim();
}

export function renderFindingComment(item: Finding): string {
  const change = findingChange(item);
  const fix = findingFix(item);
  const lines = [`**[${item.severity}] ${item.title}**`, '', `\`${location(item)}\``];
  if (item.detail && item.detail !== item.snippet) lines.push('', item.detail.slice(0, 1500));
  if (change) lines.push('', '当前改动：', '```', change, '```');
  if (fix) {
    lines.push('', '建议改为：');
    if (fix.includes('\n') || /[;{}=()]/.test(fix)) lines.push('```', fix, '```');
    else lines.push(fix);
  }
  return lines.join('\n');
}

export function renderMarkdown(report: ReviewReport): string {
  const findings = sortFindings(report.findings);
  const links = report.links;
  const high = findings.filter((item) => item.severity === 'high').length;
  const lines = [
    `## Code Review`,
    '',
    findings.length === 0 ? '**结论：未发现问题**' : `**结论：请处理**（high ${high}，共 ${findings.length}）`,
    '',
    `- 仓库：\`${report.repo}\``,
    links?.title ? `- 提交：${links.title}` : '',
    `- 范围：\`${report.base}\` → \`${report.head}\``,
    `- 引擎：\`${report.engine}\``,
    `- 问题数：${findings.length}`,
    links?.pipelineUrl ? `- Pipeline：${links.pipelineUrl}` : '',
    links?.logUrl ? `- JOB 日志：${links.logUrl}` : '',
    links?.pageUrl ? `- 变更：${links.pageUrl}` : '',
  ].filter((line) => line !== '');
  if (report.skippedEngineReason) lines.push(`- 引擎说明：${report.skippedEngineReason}`);
  lines.push('');
  if (findings.length === 0) {
    lines.push('未发现需要报告的问题。');
    return lines.join('\n');
  }
  for (const item of findings) {
    lines.push(`### [${item.severity}] ${item.title}`);
    lines.push(`\`${location(item)}\` · ${item.ruleId}`);
    if (item.detail && item.detail !== item.snippet) lines.push('', item.detail.slice(0, 1500));
    const change = findingChange(item);
    if (change) lines.push('', '当前改动：', '```', change, '```');
    const fix = findingFix(item);
    if (fix) lines.push('', `建议改为：${fix}`);
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}

function wecomFont(tone: 'ok' | 'warn' | 'muted', text: string): string {
  const color = tone === 'ok' ? 'info' : tone === 'warn' ? 'warning' : 'comment';
  return `<font color="${color}">${text.replace(/[<>]/g, '')}</font>`;
}

function shortLocation(item: Finding): string {
  if (!item.file) return '仓库级';
  const name = item.file.split('/').slice(-2).join('/');
  return item.line ? `${name}:${item.line}` : name;
}

function clip(text: string, max: number): string {
  const value = text.replace(/\s+/g, ' ').trim();
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}

function clipBlock(text: string, max: number): string {
  const value = text.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}

export function renderWecom(report: ReviewReport): string {
  const findings = sortFindings(report.findings);
  const high = findings.filter((item) => item.severity === 'high').length;
  const passed = findings.length === 0;
  const links = report.links;
  const jumps = [
    links?.pageUrl ? `[查看变更](${links.pageUrl})` : '',
    links?.pipelineUrl ? `[Pipeline](${links.pipelineUrl})` : '',
    links?.logUrl && links.logUrl !== links.pipelineUrl ? `[日志](${links.logUrl})` : '',
  ].filter(Boolean);
  const lines = [
    passed ? wecomFont('ok', '**已通过 · Code Review**') : wecomFont('warn', '**请处理 · Code Review**'),
    `**${clip(report.repo, 40)}**`,
    links?.title ? clip(links.title, 80) : '',
    wecomFont('muted', `${report.base} → ${report.head}`),
    passed
      ? wecomFont('ok', '未发现问题')
      : `${wecomFont('warn', `${findings.length} 个问题`)}${high > 0 ? wecomFont('muted', `，high ${high}`) : ''}`,
    jumps.join('　'),
  ].filter(Boolean);
  for (const item of findings.slice(0, 3)) {
    const tone = item.severity === 'low' || item.severity === 'info' ? 'muted' : 'warn';
    lines.push('', `> ${wecomFont(tone, item.severity)}　${clip(item.title, 48)}`);
    lines.push(`> ${wecomFont('muted', shortLocation(item))}`);
    const change = findingChange(item);
    if (change) lines.push(`> 当前改动　${wecomFont('muted', clip(change, 80))}`);
    const fix = findingFix(item);
    if (fix) lines.push(`> 建议改为　${clip(inline(fix), 80)}`);
  }
  if (findings.length > 3) lines.push('', wecomFont('muted', `其余 ${findings.length - 3} 条见 PR 评论`));
  return lines.join('\n').slice(0, 4000);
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
  return [
    wecomFont('ok', '**PR 已合并**'),
    `**${clip(pr.repo, 40)}**`,
    `#${pr.number} ${clip(pr.title, 80)}`,
    wecomFont('muted', `${pr.head} → ${pr.base}${pr.mergedBy ? `　${pr.mergedBy}` : ''}`),
    `[查看 PR](${pr.url})`,
  ].join('\n');
}

function reviewTone(findings: readonly Finding[]): { title: string; color: number } {
  const high = findings.filter((item) => item.severity === 'high').length;
  if (findings.length === 0) return { title: '已通过 · Code Review', color: 3 };
  if (high > 0) return { title: '请处理 · Code Review', color: 2 };
  return { title: '请处理 · Code Review', color: 0 };
}

function cardJumps(links: ReviewLinks | undefined): { type: number; url: string; title: string }[] {
  const jumps = [
    links?.pageUrl ? { type: 1, url: links.pageUrl, title: '查看变更' } : undefined,
    links?.pipelineUrl ? { type: 1, url: links.pipelineUrl, title: 'Pipeline' } : undefined,
    links?.logUrl && links.logUrl !== links.pipelineUrl ? { type: 1, url: links.logUrl, title: '日志' } : undefined,
  ].filter((item) => item !== undefined);
  return jumps.filter((item, index) => jumps.findIndex((other) => other.url === item.url) === index).slice(0, 3);
}

export function renderMergedWecomCard(pr: MergedPullRequest): Record<string, unknown> {
  return {
    card_type: 'text_notice',
    source: { desc: 'code-bot', desc_color: 3 },
    main_title: { title: 'PR 已合并', desc: clip(pr.repo, 30) },
    quote_area: {
      type: 1,
      url: pr.url,
      title: `#${pr.number} ${clip(pr.title, 40)}`,
      quote_text: clipBlock(`${pr.head} → ${pr.base}${pr.mergedBy ? `\n${pr.mergedBy} 合并` : ''}`, 120),
    },
    jump_list: [{ type: 1, url: pr.url, title: '查看 PR' }],
    card_action: { type: 1, url: pr.url },
  };
}

export function renderWecomCard(report: ReviewReport): Record<string, unknown> | undefined {
  const url = report.links?.pageUrl || report.links?.pipelineUrl || report.links?.logUrl;
  if (!url) return undefined;
  const findings = sortFindings(report.findings);
  const tone = reviewTone(findings);
  const high = findings.filter((item) => item.severity === 'high').length;
  const preview = findings
    .slice(0, 3)
    .map((item) => `${item.severity}  ${clip(item.title, 36)}`)
    .join('\n');
  const quote = findings.length === 0 ? '未发现问题' : preview;
  const more = findings.length > 3 ? `\n其余 ${findings.length - 3} 条见变更` : '';
  return {
    card_type: 'text_notice',
    source: { desc: 'code-bot', desc_color: tone.color },
    main_title: { title: tone.title, desc: clip(report.repo, 30) },
    quote_area: {
      type: 1,
      url,
      title: clip(report.links?.title || `${report.base} → ${report.head}`, 40),
      quote_text: clipBlock(`${quote}${more}`, 140),
    },
    horizontal_content_list: [
      { keyname: '问题', value: findings.length === 0 ? '未发现' : clip(`${findings.length} 个${high ? `，high ${high}` : ''}`, 26) },
      { keyname: '范围', value: clip(`${report.base} → ${report.head}`, 26) },
    ],
    jump_list: cardJumps(report.links),
    card_action: { type: 1, url },
  };
}
