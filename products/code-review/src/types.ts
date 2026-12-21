export type Severity = 'high' | 'medium' | 'low' | 'info';

export type FindingSource = 'rule' | 'engine';

export interface Finding {
  readonly severity: Severity;
  readonly file: string;
  readonly line: number;
  readonly title: string;
  readonly detail: string;
  readonly source: FindingSource;
  readonly ruleId: string;
}

export interface ChangedFile {
  readonly path: string;
  readonly status: 'added' | 'modified' | 'deleted' | 'renamed';
}

export interface DiffSnapshot {
  readonly base: string;
  readonly head: string;
  readonly files: readonly ChangedFile[];
  readonly patch: string;
}

export interface ReviewConfig {
  readonly engine: string;
  readonly rules: readonly string[];
  readonly ignore: readonly string[];
  readonly notify: boolean;
  readonly publish: boolean;
}

export interface ReviewReport {
  readonly repo: string;
  readonly base: string;
  readonly head: string;
  readonly engine: string;
  readonly findings: readonly Finding[];
  readonly skippedEngineReason: string | undefined;
}
