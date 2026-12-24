# private — Monorepo 说明

基于 **pnpm workspaces**、**Vite** 与 **qiankun** 的微前端仓库：主应用作为基座，多个子应用可独立开发，也可被统一挂载。

## 文档

- **文档索引**：见 [`docs/README.md`](docs/README.md)（应用端口表、横切能力现状、各专题链接）
- **本地联调**（Whistle + qiankun）：[`docs/local-dev-whistle-qiankun.md`](docs/local-dev-whistle-qiankun.md)
- **多语言**：[`docs/i18n.md`](docs/i18n.md)（全应用已接 Provider；页面文案目前仅 login 完成迁移）
- **SEO**：[`docs/seo.md`](docs/seo.md)
- **Turborepo**：[`docs/turbo.md`](docs/turbo.md)
- **Cloudflare 部署**：[`docs/cloudflare-deploy.md`](docs/cloudflare-deploy.md)
- **GitHub Pages**：[`docs/github-pages-deploy.md`](docs/github-pages-deploy.md)
- **后端**：[`backend/README.md`](backend/README.md)（`api-server`、`bot-server`）

## 技术栈（摘要）

| 领域              | 选型                                                                             |
| ----------------- | -------------------------------------------------------------------------------- |
| 包管理 / Monorepo | pnpm workspaces                                                                  |
| 任务调度 / 缓存   | Turborepo（`turbo.json`）                                                        |
| 构建与开发        | Vite（apps 里 `vite`）、TypeScript、React 19                                     |
| 微前端            | qiankun、`vite-plugin-qiankun`（子应用）                                         |
| 线上              | Cloudflare Workers（前端、接口、定时机器人）+ Neon                               |
| 接口类型 / SDK    | `@packages/openapi`：`openapi-axios-sdk`（`openapi-gen`）从 `api/*.yaml` → `packages/openapi/gen/**`    |
| 静态检查          | Oxlint（各 app 自己的 `lint` 脚本）                                              |
| 格式化            | Oxfmt（根 `pnpm format`）                                                        |
| 样式              | **Stylelint**（`configs/stylelint.config.mjs` + `@packages/stylelint-config`）   |
| Git               | Husky：**pre-commit** 跑 lint-staged；**commit-msg** 跑 commitlint（约定式提交） |

## 环境要求

- **Node.js**：GitHub Pages 构建用 **24**，Cloudflare 部署用 **22**（见 `.github/workflows`）。本地建议 22 及以上。
- **pnpm**：使用根 `packageManager` 指定版本（见根 `package.json`）。
- **Deno**：本地跑 `api-server`、`bot-server` 需要。生产这两个服务在 Cloudflare Workers。

## 快速开始

```bash
pnpm install

# 交互式选择要启动的站点应用（支持 ↑/↓ + Space 多选 + Enter 运行）
# 打开页面时勾选 main 和对应子应用，浏览器走 http://localhost:9000/
pnpm dev

# 构建 apps/console/*（Turbo 调度），产物汇总到仓库根 dist/
pnpm build
```

站点接口另开：

```bash
pnpm --filter api-server dev:db    # 读 backend/api-server/.env.local
```

公众号工作台、Office 预览：

```bash
pnpm dev:wechat
pnpm start:office
```

### 只跑部分应用（Turbo filter）

日常启动用上面的 `pnpm dev`。需要直接调 Turbo 时：

```bash
pnpm exec turbo run dev --filter=resume
pnpm exec turbo run dev --filter=main --filter=resume
pnpm exec turbo run dev --filter=resume...
```

### 新增 / 删除微前端子应用

```bash
# 交互输入子应用名称，自动创建 apps/console/<name> 并同步 qiankun、菜单、SEO、deploy 下拉等
pnpm micro-app:create

# 交互选择并删除子应用（不可删 main）
pnpm micro-app:remove
```

详见 [`packages/micro-app-cli/README.md`](packages/micro-app-cli/README.md)。

## 仓库结构

```
/
├── apps/
│   ├── console/               # 图一站点：main、login、blog、resume、skill、utils、poetry、agent、admin
│   ├── web/                   # 其余网页：wechat、office
│   │   ├── wechat/            # 公众号本机工作台
│   │   └── office/            # Office 网页预览
│   ├── mobile/local-utils/    # Expo 手机端和工具源码
│   └── desktop/               # office-engine、电脑自检
├── backend/                   # 后端：api-server、bot-server（Deno + Hono，生产在 Workers）
│   ├── api-server/
│   └── bot-server/
├── packages/                  # workspace 共享包
│   ├── ts-config/             # @packages/ts-config — TS 基础配置
│   ├── style-config/          # @packages/style-config — 公共 SCSS 变量与主题
│   ├── stylelint-config/      # @packages/stylelint-config — Stylelint 预设
│   ├── vite-build-utils/      # @packages/vite-build-utils — 构建分包等工具
│   ├── openapi/               # @packages/openapi — openapi-gen 生成 gen/，聚合 OpenApi<Name> 入口
│   ├── seo/                   # @packages/seo — applyDocumentSeo、appSeoPresets
│   ├── i18n/                  # @packages/i18n — i18next（zh-CN / en）；全应用 Provider 已接，文案仅 login 迁移完
│   └── micro-app-cli/         # @packages/micro-app-cli — 子应用 create/remove/sync 脚手架
├── api/                       # OpenAPI YAML（*.yaml）
├── dist/                      # 构建输出（根脚本 build + postbuild）
├── scripts/                   # 部署辅助脚本等
├── utils/                     # 命令行、文稿：code-review、wechat-account-article
├── docs/                      # 文档
├── .github/workflows/         # CI：Cloudflare 部署，以及把 dist 发到 GitHub Pages
├── .husky/                    # Git hooks
├── .vscode/                   # 推荐扩展与编辑器默认格式化等
├── configs/                   # Stylelint、commitlint、lint-staged、wrangler
├── pnpm-workspace.yaml
└── package.json               # 根脚本、lint-staged、共享 devDependencies
```

## 根目录常用脚本

| 命令              | 说明                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------- |
| `pnpm dev`        | 交互式选择 `apps/console/*` 后启动（内部执行 `pnpm exec turbo run dev --filter=./apps/console/<name>...`） |
| `pnpm dev:wechat` | 公众号本机接口 + 工作台，工作台在 http://127.0.0.1:5173 |
| `pnpm wechat`     | 公众号命令行，例如 `pnpm wechat -- draft list` |
| `pnpm start:office` | 编译并打开 Office 桌面预览 |
| `pnpm generate`   | 仅执行 `@packages/openapi#generate`（OpenAPI 生成）                                       |
| `pnpm typecheck`  | apps + `@packages/openapi` 的类型检查（Turbo 调度）                                       |
| `pnpm build`      | 构建 apps（Turbo 调度），并清理/写入根 `dist/`                                            |
| `pnpm postbuild`  | 复制主应用 `index.html` 为根 `index.html` / `404.html`（Workers 用 SPA 回退，不写 `_redirects`） |
| `pnpm deploy:cf`  | 本机部署前端、接口、机器人。只发一个时加 `front`、`api` 或 `bot`                 |
| 推送到 `main`     | 「Cloudflare 部署」发前端、接口、机器人（Secret `CLOUDFLARE_API_TOKEN`）；「GitHub 部署」只把 `dist/` 发到 `promise-zb.github.io` 的 `gh-pages`（Secret `GH_PAGES_TOKEN`） |
| `pnpm lint`       | 所有子应用并行执行各自的 `lint`（当前为 `oxlint --fix`）                                  |
| `pnpm review`     | 对当前仓库 diff 做代码审查；有密钥时跑 AI 审查，并可通知企业微信。说明见 `utils/code-review/README.md` |
| `pnpm lint:style` | 对仓库内 `css`/`scss` 执行 Stylelint 并尝试修复                                           |
| `pnpm format`     | 根目录执行 `oxfmt`（对齐仓库统一格式）                                                    |
| `pnpm reinit`     | 清理各包与根的 `node_modules` 与锁文件后重新 `pnpm install`（慎用）                       |

## 代码规范与 Git 钩子

- **Oxlint**：各 app 自己的 `lint` 脚本负责；提交前 lint-staged 会触发根 `pnpm lint`（Turbo 调度到 apps）。
- **Oxfmt**：格式化风格以各应用下的 `.oxfmtrc.json` 为准（若存在）；根 `pnpm format` 使用根安装的 oxfmt。注意：**oxfmt 的 `endOfLine` 需为 `lf` / `crlf` / `cr` 之一**，不支持 `auto`。
- **Stylelint**：校验/修复 CSS、SCSS；与格式化工具分工，避免重复冲突。
- **lint-staged**（见 `configs/lintstagedrc.mjs`）：使用“函数式命令”避免把文件列表拼到 Turbo 任务后面。
- **commitlint**：提交信息需符合 [Conventional Commits](https://www.conventionalcommits.org/)（`@commitlint/config-conventional`）。若提交被拒，一般是**说明文案格式**问题，与某条 oxlint 规则无直接关系。

## 编辑器建议

推荐安装仓库 `.vscode/extensions.json` 中的扩展（当前推荐 **Oxc**、**Stylelint**）。工作区已配置对部分语言使用 **Oxc** 作为默认格式化器并 **保存时格式化**；若与终端 lint 结果不一致，可尝试重载窗口或重启 TS 服务。

修改 `packages/*` 后若子应用未感知，可执行 `pnpm install` 并重启编辑器/TS Server。

## qiankun 与联调

- 主应用在路由对应位置需提供子应用挂载容器（见 `apps/console/main` 内 qiankun 注册）。
- 各微应用 `vite.config` 使用 `vite-plugin-qiankun`；**开发端口与 `base` 以 `apps/console/main/src/utils/micro_apps_dev.ts` 为准**（数据源：`packages/micro-app-cli/micro-apps.registry.json`）。
- 通过 **Whistle 走线上域名** 联调：见 [`docs/local-dev-whistle-qiankun.md`](docs/local-dev-whistle-qiankun.md)（主应用 9000 代理子路径，勿在 Whistle 剥前缀）。
- 常见问题：**Target container not existed** — 先确认容器 DOM 已渲染，再注册/挂载；必要时延后到布局/路由就绪之后。

## 部署

线上主站是 Cloudflare Workers：前端 `https://private.promise-zb.workers.dev`，接口 `https://api-server.promise-zb.workers.dev`，机器人 `https://bot-server.promise-zb.workers.dev`。说明见 [`docs/cloudflare-deploy.md`](docs/cloudflare-deploy.md)。

GitHub Pages 是另一份静态镜像：`https://promise-zb.github.io/`。`.github/workflows/deploy.yml` 在推送到 `main` 时自动跑，也可以手动触发：

- **all**：等同本地 `pnpm build` + `pnpm postbuild`，只把 `dist/` 发到 `promise-zb.github.io` 的 `gh-pages`
- **单个子应用**：下拉选项由 `apps/console/*` 同步至 `deploy.yml`（只覆盖对应目录，其它目录从 `promise-zb.github.io` 的 `gh-pages` 合并）

细节见 [`docs/github-pages-deploy.md`](docs/github-pages-deploy.md)。
