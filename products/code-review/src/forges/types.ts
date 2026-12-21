import type { ReviewReport } from '../types.js';

export type ForgeId = 'local' | 'github' | 'gitee' | 'gitlab';

export interface Forge {
  readonly id: ForgeId;
  publish(report: ReviewReport, markdown: string): Promise<string>;
}
