import { MICRO_APP_SUB_APPS } from './microApps.generated';

export const OVERVIEW = {
  title: '工作台',
  subtitle:
    'pnpm workspace + Turbo 的 Monorepo。前端 apps/console/* 由 qiankun 挂载，后端 backend/api-server 实现 api/api-server.yaml，子应用通过 OpenAPI 生成的 SDK 调接口。线上前端发到 Cloudflare Workers 和 GitHub Pages。',
};

export const SUB_APPS = [
  {
    key: 'main',
    name: 'main',
    path: '/home',
    devPort: '9000',
    role: '主应用',
    desc: '顶栏、浅色/暗色主题、路由壳层、子应用注册和加载态。控制台首页就是本页。打开 `/home` 时用 `@packages/seo` 写入宿主页 SEO。',
  },
  ...MICRO_APP_SUB_APPS,
] as const;

export type PackageLink = {
  label: string;
  href: string;
  /** 站内路径用 React Router；外链新窗口打开 */
  external?: boolean;
};

export type PackageItem = {
  name: string;
  desc: string;
  links?: readonly PackageLink[];
};

export const PACKAGES: readonly PackageItem[] = [
  {
    name: '@packages/style-config',
    desc: '跨应用 Sass 变量、主题 mixin、语义色板(CSS 变量，对齐 Ant Design 深浅色)。',
  },
  { name: '@packages/ts-config', desc: 'TypeScript 工程引用与全局类型声明。' },
  { name: '@packages/vite-build-utils', desc: 'Vite 构建分包，以及读取 configs/.env.deploy.local 里的部署标记。' },
  { name: '@packages/stylelint-config', desc: 'Stylelint 共享配置。' },
  {
    name: '@packages/openapi',
    desc: 'Monorepo 内 OpenAPI 工作流：api/*.yaml + packages/openapi/openapi.config.ts → 自研 openapi-axios-sdk（openapi-gen）→ packages/openapi/gen/；包内 pnpm run generate / typecheck，仓库根 pnpm run generate。与 backend/api-server 配套。',
    links: [
      { label: 'SDK 使用说明（utils 子应用）', href: '/utils/openapi' },
      {
        label: 'openapi-axios-sdk（自研，npm）',
        href: 'https://www.npmjs.com/package/openapi-axios-sdk',
        external: true,
      },
    ],
  },
  {
    name: '@packages/seo',
    desc: '运行时 SEO：`applyDocumentSeo` 同步宿主 `document` 的 title、description、Open Graph、Twitter Card 与 canonical；`appSeoPresets` 提供主应用与各子应用默认文案。主应用在 `/home`、子应用在 `render` 入口调用；详见 `docs/seo.md`。',
  },
  {
    name: '@packages/micro-app-cli',
    desc: '微前端子应用脚手架：`pnpm micro-app:create` 创建、`pnpm micro-app:remove` 删除。会同步 registry、qiankun 注册、主应用菜单、SEO、首页子应用表，以及 GitHub Pages 部署下拉。',
  },
  {
    name: '@packages/i18n',
    desc: '共享多语言（i18next）：全站 `private_locale`；全部子应用已挂 `I18nProvider`+`AntdLocaleProvider`，login 文案已迁移，其余命名空间预留。详见 `docs/i18n.md`。',
  },
] as const;

export const TECH_STACK = {
  runtime: [
    'React 19',
    'React Router 7',
    'Ant Design 6',
    '@ant-design/icons',
    'qiankun 2.x',
    'vite-plugin-qiankun',
    'Sass',
  ],
  build: ['Vite 8', 'TypeScript ~6.0.3', 'Rolldown', 'openapi-axios-sdk（自研 openapi-gen）'],
  workspace: ['pnpm 10 workspace', 'Turbo 2.x', 'apps/console/* + packages/* + backend/* + api/*.yaml'],
  backend: ['Deno', 'Hono', 'PostgreSQL（Neon）', 'Cloudflare Workers'],
  quality: ['oxlint', 'stylelint', 'oxfmt', 'husky', 'lint-staged', 'commitlint'],
  deploy: ['Cloudflare Workers 前端', 'GitHub Pages', 'Cloudflare Workers 接口与机器人'],
} as const;

export const ARCHITECTURE = {
  routing:
    '主应用使用 React Router 7：`/` 重定向至 `/home` 展示控制台；`/agent`、`/blog`、`/resume`、`/admin` 等前缀与 qiankun 的 `activeRule` 对齐。子应用挂载点为布局内的 `#sub-app`；其中 `resume` 子应用内将 `/resume` 重定向至 `/resume/home` 展示简历页。未匹配子应用的路由由主应用壳层承载。',
  buildDeploy:
    '子应用各自 `vite build`，产物写到仓库根目录 `dist/<app>/`，生产 `base` 是同源子路径（如 `/agent/`）。配置在 `configs/`：Stylelint、commitlint、lint-staged，以及前端 Workers 用的 `configs/wrangler.jsonc`。推送到 main 后，同一份 `dist/` 发到 Cloudflare Workers（https://private.promise-zb.workers.dev）和 GitHub Pages（https://promise-zb.github.io，静态文件在 promise-zb.github.io 的 gh-pages）。GitHub Pages 可按子应用单独发布。',
  globalState:
    '通过 qiankun `initGlobalState` 维护全局状态（如子应用加载中 `loading`、当前应用名 `loadingAppName`），在 `beforeMount` / `afterMount` 钩子中更新，供主应用顶栏或壳层展示加载反馈。',
  runtimeIsolation:
    '使用 `registerMicroApps` + `start` 拉起子应用生命周期；`prefetch` 关闭以降低首访噪音；`sandbox` 开启，当前未启用实验性样式隔离（`experimentalStyleIsolation: false`），依赖命名空间与约定减少样式串扰。',
  styling:
    '跨应用复用 `@packages/style-config`(Sass 变量与 mixin),语义色板以 CSS 变量挂在 `:root` / `html[data-theme]`，与主应用 `ThemeRoot` + Ant Design `algorithm` 同步切换浅/暗色，保证顶栏与子应用壳层观感一致。',
  backend:
    '接口在 Cloudflare Workers 上（https://api-server.promise-zb.workers.dev），数据库是 Neon，经 Hyperdrive 连接。子应用通过 `VITE_API_SERVER_BASE` 指向该地址；契约见 `api/api-server.yaml`，与 `@packages/openapi` 生成类型一致。本地仍用 Deno：`pnpm dev` 不启动后端，需另开终端 `pnpm --filter api-server dev:db`。',
} as const;
