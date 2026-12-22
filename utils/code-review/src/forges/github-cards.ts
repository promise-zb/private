import { findingKey, needsAction } from '../report.js';
import type { Finding } from '../types.js';

export interface ReviewCommentPayload {
  readonly path: string;
  readonly body: string;
  readonly line?: number;
  readonly side?: 'RIGHT';
  readonly subject_type?: 'file' | 'line';
}

export interface ReviewThread {
  readonly id: string;
  readonly isResolved: boolean;
  readonly key: string;
  readonly commentId?: number;
  readonly repliedFixed?: boolean;
}

export const FIXED_REPLY = '复检确认已修复。';

export function commentTarget(item: Finding, fallbackPath: string): ReviewCommentPayload {
  const path = item.file || fallbackPath;
  if (item.file && item.line > 0) {
    return { path, line: item.line, side: 'RIGHT', body: '' };
  }
  return { path, subject_type: 'file', body: '' };
}

export function pendingCards(findings: readonly Finding[], threads: readonly ReviewThread[]): Finding[] {
  const known = new Set(threads.map((thread) => thread.key));
  return findings.filter((item) => !known.has(findingKey(item)));
}

export function staleThreads(findings: readonly Finding[], threads: readonly ReviewThread[]): ReviewThread[] {
  const live = new Set(findings.map((item) => findingKey(item)));
  return threads.filter((thread) => !thread.isResolved && !live.has(thread.key));
}

export function unresolvedCount(threads: readonly ReviewThread[]): number {
  return threads.filter((thread) => !thread.isResolved).length;
}

export function canApprove(findings: readonly Finding[], threads: readonly ReviewThread[]): boolean {
  if (needsAction(findings) || unresolvedCount(threads) > 0) return false;
  const known = new Set(threads.map((thread) => thread.key));
  return findings.every((item) => known.has(findingKey(item)));
}
