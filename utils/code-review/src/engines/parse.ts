import type { Finding, Severity } from '../types.js';

const aliases: Record<string, Severity> = {
  p1: 'P1',
  high: 'P1',
  p0: 'P1',
  p2: 'P2',
  medium: 'P2',
  p3: 'P3',
  low: 'P3',
  info: 'P3',
  nit: 'P3',
};

export function normalizeSeverity(value: unknown): Severity {
  if (typeof value !== 'string') return 'P2';
  return aliases[value.trim().toLowerCase()] ?? 'P2';
}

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
        severity: 'P3',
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
      return [
        {
          severity: normalizeSeverity(row.severity),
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
        severity: 'P3',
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
