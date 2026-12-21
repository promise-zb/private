import type { Finding, ReviewReport } from './types.js';

const order = { high: 0, medium: 1, low: 2, info: 3 };

export function sortFindings(findings: readonly Finding[]): Finding[] {
  return [...findings].sort((a, b) => order[a.severity] - order[b.severity]);
}

export function renderMarkdown(report: ReviewReport): string {
  const findings = sortFindings(report.findings);
  const lines = [
    `## Code Review`,
    '',
    `- 仓库：\`${report.repo}\``,
    `- 范围：\`${report.base}\` → \`${report.head}\``,
    `- 引擎：\`${report.engine}\``,
    `- 问题数：${findings.length}`,
  ];
  if (report.skippedEngineReason) lines.push(`- 引擎说明：${report.skippedEngineReason}`);
  lines.push('');
  if (findings.length === 0) {
    lines.push('未发现需要报告的问题。');
    return lines.join('\n');
  }
  for (const item of findings) {
    const loc = item.file ? `\`${item.file}${item.line ? `:${item.line}` : ''}\`` : '（仓库级）';
    lines.push(`### [${item.severity}] ${item.title}`);
    lines.push(`${loc} · ${item.ruleId}`);
    if (item.detail) lines.push('', item.detail);
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}

export function renderWecom(report: ReviewReport): string {
  const findings = sortFindings(report.findings);
  const high = findings.filter((item) => item.severity === 'high').length;
  const lines = [
    `**Code Review** ${report.repo}`,
    `范围 ${report.base} → ${report.head}`,
    `问题 ${findings.length} 个，其中 high ${high} 个`,
  ];
  for (const item of findings.slice(0, 8)) {
    const loc = item.file ? `${item.file}${item.line ? `:${item.line}` : ''}` : 'repo';
    lines.push(`> [${item.severity}] ${loc} ${item.title}`);
  }
  if (findings.length > 8) lines.push(`> 其余 ${findings.length - 8} 条见 CI 日志或 PR 评论`);
  if (report.skippedEngineReason) lines.push(`引擎：${report.skippedEngineReason}`);
  return lines.join('\n');
}
