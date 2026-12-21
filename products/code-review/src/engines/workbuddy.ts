import type { ReviewEngine } from './types.js';

export const workbuddyEngine: ReviewEngine = {
  id: 'workbuddy',
  async review() {
    return {
      findings: [],
      skippedReason:
        'WorkBuddy 引擎尚未接入。实现 engines/workbuddy.ts 后，把 .review.yml 的 engine 改成 workbuddy 即可。',
    };
  },
};
