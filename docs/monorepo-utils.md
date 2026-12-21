# 独立产品并入当前仓库

应用代码按运行端放进 `apps/console/`、`apps/web/`、`apps/mobile/`、`apps/desktop/`。站点微前端在 `apps/console/`，和 `apps/web/` 平级。公共组件继续放 `packages/`。命令行、文稿和本地数据留在 `utils/`。

站点构建和 Cloudflare 部署只扫 `apps/console/` 里的微前端。本机工作台、手机端和桌面端不进站点 `dist/`。

## 站点构建扫哪些目录

当前仓库已经是 pnpm workspace + Turborepo：

- `pnpm build` 构建 `apps/console/*` 里的站点微前端。根 `dist/` 只汇总这些应用。
- Cloudflare 部署下拉由站点微前端生成（`pnpm run deploy:sync-workflow-options`）。
- `pnpm dev`、`pnpm micro-app:create` 也只认 `apps/console/` 里的 qiankun 子应用。

`packages/` 是站点共享库（`@packages/*`）。`backend/` 是站点后端（`api-server`、`bot-server`，生产在 Workers）。`wechat`、`office` 放在 `apps/web/`，不进站点构建和部署下拉。以后不属于这套站点的网页也直接放在 `apps/web/`。

## 目标目录

```text
/
├── apps/
│   ├── console/                   # 站点微前端：main/ login/ agent/ blog/ admin/ skill/ resume/ utils/ poetry/
│   ├── web/                       # 其余网页
│   │   ├── wechat/                # 公众号本机工作台
│   │   └── office/                # Office 网页预览
│   ├── mobile/
│   │   └── local-utils/           # Expo 手机端和工具源码
│   └── desktop/
│       ├── office-engine/         # Rust 桌面引擎
│       └── self_check/            # macOS 电脑自检
├── packages/                      # 站点共享包 @packages/*
├── backend/                       # 站点后端（Workers）
├── api/                           # 站点 OpenAPI
└── utils/
    ├── wechat-account-article/    # 公众号命令行、文稿和本地数据
    │   ├── cli/
    │   ├── collections/
    │   └── data/
    └── code-review/               # 自用代码审查 CLI
```

`utils/wechat-account-article/cli` 的 `workspaceRoot()` 指到产品目录，再去读 `collections/`。阅读页是站点子应用 `apps/console/poetry`，开发时从产品目录读同一份文稿。`apps/mobile/local-utils/metro.config.js` 的监听目录指到仓库根，因为依赖装在根上的 `node_modules`。

## 三个产品怎么交付

| 产品 | 本机 | 对外发布 | 不做什么 |
| --- | --- | --- | --- |
| wechat-account-article | `cli` + `apps/web/wechat` 一起跑，页面只访问本机接口，由接口去调公众号。密钥留在 `cli/.env` | 阅读页是 `apps/console/poetry`，菜单「诗词赏析」，跟站点一起构建并部署到 Workers。文稿在产品目录 `collections/` | 不把 AppSecret 放到页面或站点后端。本机工作台不进站点 `dist/` |
| local-utils | 网页是 `apps/console/utils` 里的四个路由，跟站点一起构建。手机端就在 `apps/mobile/local-utils`，用 Expo 打安卓包，产物在 `apps/mobile/local-utils/version/`（已 gitignore） | 网页随站点部署。安卓包自己安装 | 不单独做一套网页壳 |
| office-engine | 预览包在 `apps/web/office`，`pnpm demo` 打开网页 | 后续发布 `office-preview`。主包只含 Office 预览，PDF 按需加载 `pdfjs-dist` | 不参与站点 `pnpm build` |
| code-review | 仓库根执行 `pnpm review` | 无。给自己的 GitHub / Gitee 仓库用 | 不进站点 `dist/`，不参与 Cloudflare 部署 |

## 包管理

根 `pnpm-workspace.yaml` 用明确路径挂上产品包，避免 `utils/**` 把文稿、Rust 源码和空目录扫进去：

```yaml
packages:
  - apps/web/*
  - apps/console/*
  - apps/mobile/local-utils
  - apps/mobile/local-utils/tools/*
  - backend/*
  - packages/*
  - utils/wechat-account-article/cli
  - utils/code-review
```

全仓只保留这一份 workspace 和一份 `pnpm-lock.yaml`。两个产品自己的 `pnpm-workspace.yaml` 和 lockfile 在合并时删掉，依赖重新安装。

`office-engine` 的网页预览包注册为 `apps/web/office`。站点构建仍不编译这个包。旧的桌面 Rust 源码还留在 `crates/`，不再作为交付物。

包名维持现状，和站点共享包错开：

- 站点：`@packages/*`
- 公众号：`@wechat-oa/cli`、`@wechat-oa/web`。阅读页包名是站点里的 `poetry`
- 本地工具：`@local/app`、`@local/*`。网页包名是站点里的 `utils`

根脚本继续只构建站点。产品用单独命令：

| 命令                      | 作用                                                    |
| ------------------------- | ------------------------------------------------------- |
| `pnpm build` / `pnpm dev` | 站点微前端 `apps/console/*`                         |
| `pnpm dev:wechat`         | 公众号本机接口 + 工作台，工作台在 http://127.0.0.1:5173 |
| `pnpm wechat -- …`        | 公众号命令行                                            |
| `pnpm --filter utils dev` | 工具箱网页，含 local-utils 的四个工具                   |
| `pnpm start:office`       | 编译并打开 Office                                       |

`turbo.json` 的 `build` 任务可以继续存在。根脚本只构建 `apps/console/*`，`wechat` 和 `office` 不会写进站点 `dist/`。部署下拉同样只列站点微前端。

## 前后端怎么分

站点面和产品面各管各的后端。

- 站点接口、定时机器人、OpenAPI 契约：`backend/` + `api/` + `packages/openapi`。线上跟着 Cloudflare 走。
- 某个产品自己的服务：放在 `utils/<名字>/` 里它已经在用的目录，例如公众号的 `cli/`。和站点的 `backend/` 不混。
- 只在产品内部用的源码直接放在产品目录里。要给站点和其他产品一起用的库，再提升到根 `packages/`。

公众号的本机接口在 `utils/wechat-account-article/cli`。它不是对外服务，密钥和草稿数据都在本机。阅读页不调用这个接口。以后如果要做成可部署的服务，再在 `utils/wechat-account-article/backend/` 里新建。local-utils 有服务端代码时再在 `apps/mobile/local-utils/backend/` 新建，现在不预建。

以后再并仓库时，应用代码按运行端放进 `apps/console/`、`apps/web/`、`apps/mobile/` 或 `apps/desktop/`。命令行、文稿和本地数据可以继续放在 `utils/<name>/`。

若新仓库其实是站点的一个页面，就走现有的 `pnpm micro-app:create`，放进 `apps/console/<name>`，接口进 `backend/` 和 `api/`。

## 合并时会碰到的几件事

这些留到真正搬目录时处理，不影响上面的摆法。

1. **用 `git subtree` 把历史带进来**，前缀就是 `utils/<名字>`。`node_modules`、`dist`、`target`、`.pnpm-store`、`version/`、`.env` 不进仓库。公众号的 `data/` 继续忽略。
2. **TypeScript 版本**。本仓根上把 `typescript` 锁在 `~6.0.3`。local-utils 原来是 5.9，迁入后以根 overrides 为准。
3. **pnpm 链接方式**。本仓用默认的隔离 `node_modules`，没有沿用 local-utils 的 `node-linker=hoisted`。`apps/mobile/local-utils/metro.config.js` 已把 `watchFolders` 和 `nodeModulesPaths` 指到仓库根，并打开 symlink。
4. **格式化范围**。根上的 oxfmt 会扫到新产品。`collections/` 里的文稿、`crates/` 里的 Rust、构建产物要排除，和公众号仓库现在「文稿不参与格式化」一致。
5. **密钥**。`utils/wechat-account-article/cli/.env` 只留在本机。阅读页不读这个文件。`data/` 同样不入库。

## 已经迁入的

`local-utils` 的工具、手机端和文档在 `apps/mobile/local-utils/`。网页不再单独做一个 `web/` 壳，四个工具挂在 `apps/console/utils` 的 `/utils/floor-area`、`/utils/sign`、`/utils/cidr`、`/utils/sz-map`。原来的股票持仓成本和 OpenAPI 说明还在这个子应用里。

公众号的命令行和文稿在 `utils/wechat-account-article/`。工作台在 `apps/web/wechat`。阅读页是 `apps/console/poetry`，站点菜单「诗词赏析」，路径 `/poetry`，跟站点一起发到 Workers。撰写文稿的技能在 `.cursor/skills/` 下的 `songci300-article`、`songsi300-article`、`yuanci100-article`、`yuanshi100-article`、`yuanqu300-article`。

本机电脑自检在 `apps/desktop/self_check/`。它不进 pnpm workspace，也不参与站点构建。

Office 引擎在 `apps/desktop/office-engine/`。Cargo workspace 留在这个目录，不进 pnpm workspace，不参与 `pnpm build`。仓库根执行 `pnpm start:office`。行数检查技能在 `.cursor/skills/rust-file-size`。源目录没有 git 历史，这次是按文件拷进来的，`target/` 没有带进来。
