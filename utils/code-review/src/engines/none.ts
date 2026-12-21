import type { ReviewEngine } from './types.js';

export const noneEngine: ReviewEngine = {
  id: 'none',
  async review() {
    return { findings: [], skippedReason: 'engine=none，只跑静态规则' };
  },
};
