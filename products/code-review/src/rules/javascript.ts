import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { runCmd } from '../cmd.js';
import type { ChangedFile, Finding } from '../types.js';
import type { RulePack } from './types.js';

const jsExt = /\.(?:[cm]?[jt]sx?)$/;

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

function changedJs(files: readonly ChangedFile[]): string[] {
  return files.filter((file) => file.status !== 'deleted' && jsExt.test(file.path)).map((file) => file.path);
}

function toolFinding(ruleId: string, title: string, output: string): Finding {
  return {
    severity: 'medium',
    file: '',
    line: 0,
    title,
    detail: output.trim().slice(0, 4000),
    source: 'rule',
    ruleId,
  };
}

async function runLocalBin(cwd: string, bin: string, args: readonly string[]): Promise<string | undefined> {
  const local = join(cwd, 'node_modules', '.bin', bin);
  if (!(await exists(local))) return undefined;
  const result = await runCmd(local, args, cwd);
  if (result.code === 0) return undefined;
  return `${result.stdout}\n${result.stderr}`.trim();
}

export const javascriptPack: RulePack = {
  id: 'javascript',
  detect: (files) => changedJs(files).length > 0,
  async run(cwd, files) {
    const targets = changedJs(files);
    const findings: Finding[] = [];
    const oxlint = await runLocalBin(cwd, 'oxlint', targets);
    if (oxlint) findings.push(toolFinding('javascript.oxlint', 'Oxlint 发现问题', oxlint));
    if (
      (await exists(join(cwd, 'eslint.config.js'))) ||
      (await exists(join(cwd, '.eslintrc.cjs'))) ||
      (await exists(join(cwd, '.eslintrc.json')))
    ) {
      const eslint = await runLocalBin(cwd, 'eslint', targets);
      if (eslint) findings.push(toolFinding('javascript.eslint', 'ESLint 发现问题', eslint));
    }
    const oxfmt = await runLocalBin(cwd, 'oxfmt', ['--check', ...targets]);
    if (oxfmt) findings.push(toolFinding('javascript.oxfmt', 'Oxfmt 格式不一致', oxfmt));
    if (
      (await exists(join(cwd, '.prettierrc'))) ||
      (await exists(join(cwd, '.prettierrc.json'))) ||
      (await exists(join(cwd, 'prettier.config.js')))
    ) {
      const prettier = await runLocalBin(cwd, 'prettier', ['--check', ...targets]);
      if (prettier) findings.push(toolFinding('javascript.prettier', 'Prettier 格式不一致', prettier));
    }
    return findings;
  },
};
