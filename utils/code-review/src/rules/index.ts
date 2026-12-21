import type { ChangedFile, Finding } from '../types.js';
import { genericPack } from './generic.js';
import { goPack } from './go.js';
import { javascriptPack } from './javascript.js';
import { rustPack } from './rust.js';
import type { RulePack } from './types.js';

export const rulePacks: readonly RulePack[] = [genericPack, javascriptPack, goPack, rustPack];

export async function runRulePacks(
  cwd: string,
  enabled: readonly string[],
  files: readonly ChangedFile[],
  patch: string,
): Promise<Finding[]> {
  const findings: Finding[] = [];
  for (const pack of rulePacks) {
    if (!enabled.includes(pack.id) || !pack.detect(files)) continue;
    findings.push(...(await pack.run(cwd, files, patch)));
  }
  return findings;
}
