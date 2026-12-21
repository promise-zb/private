import type { ChangedFile, Finding } from '../types.js';
import type { RulePack } from './types.js';

const secretPatterns: { readonly id: string; readonly re: RegExp; readonly title: string }[] = [
  { id: 'generic.private-key', re: /-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/, title: '疑似私钥写入代码' },
  { id: 'generic.aws-key', re: /AKIA[0-9A-Z]{16}/, title: '疑似 AWS Access Key' },
  {
    id: 'generic.generic-secret',
    re: /(?:api[_-]?key|secret|token|password)\s*[:=]\s*['"][^'"]{8,}['"]/i,
    title: '疑似密钥写在源码里',
  },
];

const dangerPatterns: { readonly id: string; readonly re: RegExp; readonly title: string }[] = [
  { id: 'generic.eval', re: /\beval\s*\(/, title: '新增了 eval 调用' },
  { id: 'generic.child-process-exec', re: /(?<![.\w])(?:exec|execSync)\s*\(/, title: '新增了 shell exec 调用' },
];

export function scanPatch(patch: string): Finding[] {
  const findings: Finding[] = [];
  let file = '';
  let line = 0;
  for (const raw of patch.split('\n')) {
    if (raw.startsWith('+++ b/')) {
      file = raw.slice(6);
      continue;
    }
    if (raw.startsWith('@@')) {
      const match = /\+(\d+)/.exec(raw);
      line = match ? Number(match[1]) : 0;
      continue;
    }
    if (raw.startsWith('+') && !raw.startsWith('+++')) {
      const text = raw.slice(1);
      for (const item of [...secretPatterns, ...dangerPatterns]) {
        if (item.re.test(text)) {
          findings.push({
            severity: item.id.includes('secret') || item.id.includes('key') ? 'high' : 'medium',
            file,
            line,
            title: item.title,
            detail: text.trim().slice(0, 200),
            source: 'rule',
            ruleId: item.id,
          });
        }
      }
      line += 1;
      continue;
    }
    if (!raw.startsWith('-')) line += 1;
  }
  return findings;
}

export const genericPack: RulePack = {
  id: 'generic',
  detect: (files) => files.some((file) => file.status !== 'deleted'),
  async run(_cwd, _files: readonly ChangedFile[], patch) {
    return scanPatch(patch);
  },
};
