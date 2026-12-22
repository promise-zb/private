import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { runCmd } from '../cmd.js';
import type { ChangedFile, Finding } from '../types.js';
import { locateFromOutput } from './locate.js';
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

function toolFinding(
  ruleId: string,
  title: string,
  output: string,
  suggestion: string,
  severity: Finding['severity'] = 'P2',
): Finding {
  const text = output.trim();
  const loc = locateFromOutput(text);
  const snippet = text
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  return {
    severity,
    file: loc.file,
    line: loc.line,
    title,
    detail: text.slice(0, 4000),
    snippet: snippet?.slice(0, 200),
    suggestion,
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
    if (oxlint)
      findings.push(
        toolFinding(
          'javascript.oxlint',
          'Oxlint 发现问题',
          oxlint,
          '按 Oxlint 指出的文件和行修改，然后重新跑 oxlint。',
        ),
      );
    if (
      (await exists(join(cwd, 'eslint.config.js'))) ||
      (await exists(join(cwd, '.eslintrc.cjs'))) ||
      (await exists(join(cwd, '.eslintrc.json')))
    ) {
      const eslint = await runLocalBin(cwd, 'eslint', targets);
      if (eslint)
        findings.push(
          toolFinding(
            'javascript.eslint',
            'ESLint 发现问题',
            eslint,
            '按 ESLint 指出的文件和行修改，能自动修的可先跑 eslint --fix。',
          ),
        );
    }
    const oxfmt = await runLocalBin(cwd, 'oxfmt', ['--check', ...targets]);
    if (oxfmt)
      findings.push(
        toolFinding(
          'javascript.oxfmt',
          'Oxfmt 格式不一致',
          oxfmt,
          '对报出的文件执行 oxfmt 或仓库的 format 命令，再提交格式化结果。',
          'P3',
        ),
      );
    if (
      (await exists(join(cwd, '.prettierrc'))) ||
      (await exists(join(cwd, '.prettierrc.json'))) ||
      (await exists(join(cwd, 'prettier.config.js')))
    ) {
      const prettier = await runLocalBin(cwd, 'prettier', ['--check', ...targets]);
      if (prettier)
        findings.push(
          toolFinding(
            'javascript.prettier',
            'Prettier 格式不一致',
            prettier,
            '对报出的文件执行 prettier --write，再提交格式化结果。',
            'P3',
          ),
        );
    }
    return findings;
  },
};
