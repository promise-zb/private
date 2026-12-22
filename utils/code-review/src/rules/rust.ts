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

async function findManifestRoot(cwd: string, files: readonly ChangedFile[], name: string): Promise<string | undefined> {
  if (await exists(join(cwd, name))) return cwd;
  for (const file of files) {
    let dir = dirname(join(cwd, file.path));
    while (dir.startsWith(cwd)) {
      if (await exists(join(dir, name))) return dir;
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
    detail: output.trim().slice(-4000),
    snippet: output
      .trim()
      .split('\n')
      .find((line) => line.trim())
      ?.slice(0, 200),
    suggestion: '按工具输出修改对应 Rust 文件，再重新执行 cargo fmt 或 cargo clippy。',
    source: 'rule',
    ruleId,
  };
}

export const rustPack: RulePack = {
  id: 'rust',
  detect: (files) => files.some((file) => file.path.endsWith('.rs') && file.status !== 'deleted'),
  async run(cwd, files) {
    const cargoRoot = await findManifestRoot(cwd, files, 'Cargo.toml');
    if (!cargoRoot) return [];
    if (!(await commandExists('cargo', cargoRoot))) return [];
    const findings: Finding[] = [];
    const fmt = await runCmd('cargo', ['fmt', '--all', '--', '--check'], cargoRoot);
    if (fmt.code !== 0)
      findings.push(toolFinding('rust.fmt', 'cargo fmt 格式不一致', `${fmt.stdout}\n${fmt.stderr}`, 'P3'));
    const clippy = await runCmd('cargo', ['clippy', '--all-targets', '--', '-D', 'warnings'], cargoRoot, 180_000);
    if (clippy.code !== 0)
      findings.push(toolFinding('rust.clippy', 'cargo clippy 发现问题', `${clippy.stdout}\n${clippy.stderr}`));
    return findings;
  },
};
