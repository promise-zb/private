export type Severity = 'P1' | 'P2' | 'P3';

export type FindingSource = 'rule' | 'engine';

export interface Finding {
  readonly severity: Severity;
  readonly file: string;
  readonly line: number;
  readonly title: string;
  readonly detail: string;
  readonly snippet?: string;
  readonly suggestion?: string;
  readonly source: FindingSource;
  readonly ruleId: string;
}

export type ReviewTrigger = 'opened' | 'updated' | 'refresh';

export interface ReviewLinks {
  readonly title?: string;
  readonly pageUrl?: string;
  readonly pipelineUrl?: string;
  readonly logUrl?: string;
  readonly number?: number;
  readonly author?: string;
  readonly trigger?: ReviewTrigger;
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
  readonly links?: ReviewLinks;
}
