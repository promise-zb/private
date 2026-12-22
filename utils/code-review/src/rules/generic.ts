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
  {
    id: 'generic.wecom-webhook',
    re: /qyapi\.weixin\.qq\.com\/cgi-bin\/webhook\/send\?key=[0-9a-fA-F-]{8,}/,
    title: '疑似企业微信 Webhook 写入代码',
  },
];

const dangerPatterns: { readonly id: string; readonly re: RegExp; readonly title: string }[] = [
  { id: 'generic.eval', re: /(?<!fn\s)(?<![.\w])eval\s*\(/, title: '新增了 eval 调用' },
  { id: 'generic.child-process-exec', re: /(?<![.\w])(?:exec|execSync)\s*\(/, title: '新增了 shell exec 调用' },
];

const suggestions: Record<string, string> = {
  'generic.private-key': '删掉这行私钥，改从密钥管理系统或环境变量读取，并轮换已经暴露的密钥。',
  'generic.aws-key': '删掉这行 Access Key，改用环境变量，并在云控制台轮换这把密钥。',
  'generic.generic-secret': '不要把密钥写进源码。改成读取环境变量，例如 `process.env.API_KEY`，并轮换已写入仓库的值。',
  'generic.wecom-webhook': '不要把企业微信 Webhook 写进仓库。改放到 CI Secret 或本机 `.env`，并轮换已泄露的机器人。',
  'generic.eval': '去掉 eval，改成明确的函数调用或 JSON.parse 等受限解析。',
  'generic.child-process-exec': '不要把外部输入拼进 shell。改用参数数组，例如 `execFile("git", ["status"])`。',
};

function publicLine(ruleId: string, text: string): string {
  const trimmed = text.trim().slice(0, 200);
  if (!ruleId.includes('key') && !ruleId.includes('secret') && !ruleId.includes('webhook')) return trimmed;
  return trimmed
    .replace(/AKIA[0-9A-Z]{16}/g, 'AKIA****************')
    .replace(/(key=)[0-9a-fA-F-]{8,}/g, '$1***')
    .replace(/(['"`])[^'"`]{4,}\1/g, '$1***$1')
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----/g, '-----BEGIN *** PRIVATE KEY-----');
}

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
          const snippet = publicLine(item.id, text);
          findings.push({
            severity:
              item.id.includes('secret') || item.id.includes('key') || item.id.includes('webhook') ? 'P1' : 'P2',
            file,
            line,
            title: item.title,
            detail: snippet,
            snippet,
            suggestion: suggestions[item.id],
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
