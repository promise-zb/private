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

export function renderWecom(report: ReviewReport): string {
  const findings = sortFindings(report.findings);
  const high = findings.filter((item) => item.severity === 'high').length;
  const links = report.links;
  const jumps = [
    links?.pipelineUrl ? `[查看 Pipeline](${links.pipelineUrl})` : '',
    links?.logUrl && links.logUrl !== links.pipelineUrl ? `[查看 JOB 日志](${links.logUrl})` : '',
    links?.pageUrl ? `[查看变更](${links.pageUrl})` : '',
  ].filter(Boolean);
  const lines = [
    findings.length === 0 ? `**Code Review 通过** ${report.repo}` : `**Code Review 请处理** ${report.repo}`,
    links?.title ? links.title : '',
    `范围 ${report.base} → ${report.head}`,
    `问题 ${findings.length} 个，其中 high ${high} 个`,
    jumps.join('  '),
  ].filter(Boolean);
  for (const item of findings.slice(0, 5)) {
    lines.push('', `> **[${item.severity}]** ${item.title}`);
    lines.push(`> \`${location(item)}\``);
    if (item.detail && item.detail !== item.snippet) lines.push(`> ${inline(item.detail).slice(0, 160)}`);
    const change = findingChange(item);
    if (change) lines.push(`> 当前改动：\`${change}\``);
    const fix = findingFix(item);
    if (fix) lines.push(`> 建议改为：${inline(fix).slice(0, 200)}`);
  }
  if (findings.length > 5) lines.push('', `其余 ${findings.length - 5} 条见 CI 日志或 PR 评论`);
  if (report.skippedEngineReason) lines.push('', `引擎：${report.skippedEngineReason}`);
  return lines.join('\n').slice(0, 4000);
}

export function renderWecomCard(report: ReviewReport): Record<string, unknown> | undefined {
  const url = report.links?.pipelineUrl || report.links?.pageUrl || report.links?.logUrl;
  if (!url) return undefined;
  const findings = sortFindings(report.findings);
  const high = findings.filter((item) => item.severity === 'high').length;
  const jumps = [
    report.links?.pipelineUrl ? { type: 1, url: report.links.pipelineUrl, title: '查看 Pipeline' } : undefined,
    report.links?.logUrl ? { type: 1, url: report.links.logUrl, title: '查看 JOB 日志' } : undefined,
    report.links?.pageUrl ? { type: 1, url: report.links.pageUrl, title: '查看变更' } : undefined,
  ].filter((item) => item !== undefined);
  const unique = jumps
    .filter((item, index) => jumps.findIndex((other) => other.url === item.url) === index)
    .slice(0, 3);
  return {
    card_type: 'text_notice',
    source: {
      desc: 'code-bot',
      desc_color: findings.length === 0 ? 3 : high > 0 ? 2 : 0,
    },
    main_title: {
      title: findings.length === 0 ? 'Code Review · 未发现问题' : 'Code Review · 请处理',
      desc: report.repo,
    },
    emphasis_content: {
      title: String(findings.length),
      desc: high > 0 ? `个问题，high ${high}` : '个问题',
    },
    sub_title_text: (report.links?.title || `${report.base} → ${report.head}`).slice(0, 112),
    horizontal_content_list: [
      { keyname: '范围', value: `${report.base} → ${report.head}`.slice(0, 30) },
      { keyname: '引擎', value: report.engine },
    ],
    jump_list: unique,
    card_action: { type: 1, url },
  };
}
