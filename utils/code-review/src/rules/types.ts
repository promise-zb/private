import type { ChangedFile, Finding } from '../types.js';

export interface RulePack {
  readonly id: string;
  detect(files: readonly ChangedFile[]): boolean;
  run(cwd: string, files: readonly ChangedFile[], patch: string): Promise<Finding[]>;
}
