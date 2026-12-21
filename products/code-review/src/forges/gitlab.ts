import type { Forge } from './types.js';

export const gitlabForge: Forge = {
  id: 'gitlab',
  async publish() {
    return 'GitLab 回写尚未实现。接口已留在 forges/gitlab.ts，需要 GITLAB_TOKEN 与 MR IID。';
  },
};
