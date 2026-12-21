import { giteeForge } from './gitee.js';
import { githubForge } from './github.js';
import { gitlabForge } from './gitlab.js';
import { localForge } from './local.js';
import type { Forge, ForgeId } from './types.js';

export function detectForge(): ForgeId {
  if (process.env.GITHUB_ACTIONS === 'true') return 'github';
  if (process.env.GITLAB_CI === 'true') return 'gitlab';
  if (process.env.GITEE_GO === 'true' || process.env.GITEE_TOKEN) return 'gitee';
  return 'local';
}

export function getForge(id: ForgeId): Forge {
  if (id === 'github') return githubForge;
  if (id === 'gitee') return giteeForge;
  if (id === 'gitlab') return gitlabForge;
  return localForge;
}
