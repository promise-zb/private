/** AUTO-GENERATED — 请勿手改。运行 pnpm micro-app:sync 或 create/remove 后自动更新。 */

export const microAppMenuEntries = [
  { key: 'skill', label: '技能', sub: true },
  { key: 'resume', label: '简历', sub: true },
  { key: 'agent', label: 'AI工作台', sub: true },
  { key: 'utils', label: '工具', sub: true },
  { key: 'poetry', label: '诗词赏析', sub: true },
  { key: 'admin', label: '管理后台', sub: true },
] as const;

export const microAppMenuPaths: Record<string, string> = {
  skill: '/skill/home',
  resume: '/resume/home',
  agent: '/agent/home',
  blog: '/blog',
  utils: '/utils/list',
  poetry: '/poetry',
  admin: '/admin',
  login: '/login',
};

export const microAppBlogSurfaceKeys = ['skill', 'resume', 'utils', 'poetry'] as const;
