import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runCmd } from './cmd.js';
import type { ChangedFile, DiffSnapshot } from './types.js';

const statusMap: Record<string, ChangedFile['status']> = {
  A: 'added',
  M: 'modified',
  D: 'deleted',
  R: 'renamed',
  C: 'added',
};

export async function git(cwd: string, args: readonly string[]): Promise<string> {
  const result = await runCmd('git', args, cwd);
  if (result.code !== 0) {
    throw new Error(result.stderr.trim() || `git ${args.join(' ')} 失败`);
  }
  return result.stdout;
}

export async function resolveBase(cwd: string, explicit: string | undefined): Promise<string> {
  if (explicit?.trim()) return explicit.trim();
  if (process.env.GITHUB_BASE_REF) return `origin/${process.env.GITHUB_BASE_REF}`;
  if (process.env.CI_MERGE_REQUEST_TARGET_BRANCH_NAME) {
    return `origin/${process.env.CI_MERGE_REQUEST_TARGET_BRANCH_NAME}`;
  }
  for (const candidate of ['origin/main', 'origin/master', 'main', 'master']) {
    const probe = await runCmd('git', ['rev-parse', '--verify', candidate], cwd);
    if (probe.code === 0) return candidate;
  }
  return 'HEAD~1';
}

export function parseNameStatus(text: string): ChangedFile[] {
  const files: ChangedFile[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const parts = line.split('\t');
    const code = parts[0]?.[0] ?? 'M';
    const path = parts[parts.length - 1] ?? '';
    if (!path) continue;
    files.push({ path, status: statusMap[code] ?? 'modified' });
  }
  return files;
}

export function shouldIgnore(path: string, patterns: readonly string[]): boolean {
  return patterns.some((pattern) => matchIgnore(path, pattern));
}

function matchIgnore(path: string, pattern: string): boolean {
  if (pattern.endsWith('/**')) {
    const prefix = pattern.slice(0, -3);
    return path === prefix || path.startsWith(`${prefix}/`);
  }
  if (pattern.startsWith('*.')) return path.endsWith(pattern.slice(1));
  return path === pattern || path.endsWith(`/${pattern}`);
}

export async function collectDiff(
  cwd: string,
  base: string,
  ignore: readonly string[],
  includeWorktree: boolean,
): Promise<DiffSnapshot> {
  const mergeBase = (await git(cwd, ['merge-base', base, 'HEAD'])).trim();
  const range = includeWorktree ? [mergeBase] : [`${mergeBase}...HEAD`];
  const names = await git(cwd, ['diff', '--name-status', ...range]);
  const files = parseNameStatus(names).filter((file) => !shouldIgnore(file.path, ignore));
  const untracked: string[] = [];
  if (includeWorktree) {
    for (const path of (await git(cwd, ['ls-files', '--others', '--exclude-standard'])).split('\n')) {
      const trimmed = path.trim();
      if (!trimmed || shouldIgnore(trimmed, ignore) || files.some((file) => file.path === trimmed)) continue;
      untracked.push(trimmed);
      files.push({ path: trimmed, status: 'added' });
    }
  }
  const tracked = files.filter((file) => !untracked.includes(file.path)).map((file) => file.path);
  const patchParts: string[] = [];
  if (tracked.length > 0) patchParts.push(await git(cwd, ['diff', ...range, '--', ...tracked]));
  for (const path of untracked) patchParts.push(await untrackedPatch(cwd, path));
  const head = (await git(cwd, ['rev-parse', '--short', 'HEAD'])).trim();
  return { base: mergeBase.slice(0, 8), head, files, patch: patchParts.join('\n') };
}

async function untrackedPatch(cwd: string, path: string): Promise<string> {
  try {
    const text = await readFile(join(cwd, path), 'utf8');
    if (text.includes('\0')) return '';
    const lines = text.split('\n').map((line) => `+${line}`);
    return [
      `diff --git a/${path} b/${path}`,
      '--- /dev/null',
      `+++ b/${path}`,
      `@@ -0,0 +1,${lines.length} @@`,
      ...lines,
    ].join('\n');
  } catch {
    return '';
  }
}
