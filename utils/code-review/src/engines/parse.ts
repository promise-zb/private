import type { Finding, Severity } from '../types.js';

const severities = new Set<Severity>(['high', 'medium', 'low', 'info']);

export function parseEngineFindings(text: string): Finding[] {
  const marker = 'FINDINGS_JSON:';
  const index = text.lastIndexOf(marker);
  const raw = index >= 0 ? text.slice(index + marker.length).trim() : text.trim();
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  if (start < 0 || end <= start) {
    if (!text.trim()) return [];
    return [
      {
        severity: 'info',
        file: '',
        line: 0,
        title: '引擎返回了非结构化结果',
        detail: text.trim().slice(0, 4000),
        source: 'engine',
        ruleId: 'engine.raw',
      },
    ];
  }
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const row = item as Record<string, unknown>;
      const severity = severities.has(row.severity as Severity) ? (row.severity as Severity) : 'medium';
      return [
        {
          severity,
          file: typeof row.file === 'string' ? row.file : '',
          line: typeof row.line === 'number' ? row.line : 0,
          title: typeof row.title === 'string' ? row.title : '未命名问题',
          detail: typeof row.detail === 'string' ? row.detail : '',
          snippet: typeof row.snippet === 'string' ? row.snippet : undefined,
          suggestion: typeof row.suggestion === 'string' ? row.suggestion : undefined,
          source: 'engine' as const,
          ruleId: 'engine.cursor',
        },
      ];
    });
  } catch {
    return [
      {
        severity: 'info',
        file: '',
        line: 0,
        title: '引擎 JSON 解析失败',
        detail: text.trim().slice(0, 4000),
        source: 'engine',
        ruleId: 'engine.raw',
      },
    ];
  }
}
