import { access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { commandExists, runCmd } from '../cmd.js';
import type { ChangedFile, Finding } from '../types.js';
import { locateFromOutput } from './locate.js';
import type { RulePack } from './types.js';

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function findGoRoot(cwd: string, files: readonly ChangedFile[]): Promise<string | undefined> {
  if (await exists(join(cwd, 'go.mod'))) return cwd;
  for (const file of files) {
    let dir = dirname(join(cwd, file.path));
    while (dir.startsWith(cwd)) {
      if (await exists(join(dir, 'go.mod'))) return dir;
      const parent = dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return undefined;
}

function toolFinding(ruleId: string, title: string, output: string, severity: Finding['severity'] = 'P2'): Finding {
  const loc = locateFromOutput(output);
  return {
    severity,
    file: loc.file,
    line: loc.line,
    title,
    detail: output.trim().slice(0, 4000),
    snippet: output
      .trim()
      .split('\n')
      .find((line) => line.trim())
      ?.slice(0, 200),
    suggestion: '按工具输出修改对应 Go 文件，再重新执行 gofmt、go vet 或 golangci-lint。',
    source: 'rule',
    ruleId,
  };
}

export const goPack: RulePack = {
  id: 'go',
  detect: (files) => files.some((file) => file.path.endsWith('.go') && file.status !== 'deleted'),
  async run(cwd, files) {
    const goRoot = await findGoRoot(cwd, files);
    if (!goRoot) return [];
    const findings: Finding[] = [];
    const goFiles = files
      .filter((file) => file.path.endsWith('.go') && file.status !== 'deleted')
      .map((file) => file.path);
    if (await commandExists('gofmt', goRoot)) {
      const fmt = await runCmd('gofmt', ['-l', ...goFiles], cwd);
      if (fmt.stdout.trim()) findings.push(toolFinding('go.gofmt', 'gofmt 格式不一致', fmt.stdout, 'P3'));
    }
    if (await commandExists('go', goRoot)) {
      const vet = await runCmd('go', ['vet', './...'], goRoot);
      if (vet.code !== 0) findings.push(toolFinding('go.vet', 'go vet 发现问题', `${vet.stdout}\n${vet.stderr}`));
    }
    if (await commandExists('golangci-lint', goRoot)) {
      const lint = await runCmd('golangci-lint', ['run'], goRoot, 180_000);
      if (lint.code !== 0)
        findings.push(toolFinding('go.golangci-lint', 'golangci-lint 发现问题', `${lint.stdout}\n${lint.stderr}`));
    }
    return findings;
  },
};
