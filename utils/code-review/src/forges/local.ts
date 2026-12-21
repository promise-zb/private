import type { Forge } from './types.js';

export const localForge: Forge = {
  id: 'local',
  async publish() {
    return '本地运行，不回写代码平台';
  },
};
