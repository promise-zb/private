import type { DiffSnapshot, Finding } from '../types.js';

export interface EngineInput {
  readonly cwd: string;
  readonly diff: DiffSnapshot;
  readonly ruleFindings: readonly Finding[];
}

export interface EngineResult {
  readonly findings: readonly Finding[];
  readonly skippedReason: string | undefined;
}

export interface ReviewEngine {
  readonly id: string;
  review(input: EngineInput): Promise<EngineResult>;
}
