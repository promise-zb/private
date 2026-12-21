# 独立产品并入当前仓库

三个仓库按「怎么交付」放进 `products/`，现有站点继续留在 `apps/`、`packages/`、`backend/`、`api/`。`local-utils`、公众号和 office-engine 已经按这个边界迁进来。

判断只有一条：跟现有站点同一次 `pnpm build`、同一次 Cloudflare 部署的，继续放站点目录；单独发布，或只在本机打包自用的，整仓放进 `products/<名字>/`。产品自己的前端、后端、文稿、引擎都留在这个产品目录里，以后再来的仓库也按这条归类。

## 为什么单独开 `products/`

当前仓库已经是 pnpm workspace + Turborepo：

- `pnpm build` 是 `turbo run build --filter=./apps/*`，根 `dist/` 只汇总这些应用。
- Cloudflare 部署下拉由 `apps/*` 生成（`pnpm run deploy:sync-workflow-options`）。
- `pnpm dev`、`pnpm micro-app:create` 也只认 `apps/` 里的 qiankun 子应用。

`packages/` 是站点共享库（`@packages/*`）。`backend/` 是站点后端（`api-server`、`bot-server`，生产在 Workers）。把公众号、本地工具、Office 引擎摊进这三处，会进站点构建、部署下拉和微前端注册。

三个仓库各自已经有内部结构，合并时保持这个结构，只改它所在的前缀。

## 目标目录

```text
/
├── apps/                          # 线上站点微前端
├── packages/                      # 站点共享包 @packages/*
├── backend/                       # 站点后端（Workers）
├── api/                           # 站点 OpenAPI
└── products/
    ├── wechat-account-article/    # 公众号：本机上传，阅读页在 apps/poetry
    │   ├── cli/                   # 本机接口，持有 AppSecret
    │   ├── web/                   # 本机工作台，只访问本机接口
    │   ├── collections/           # 文稿和封面
    │   └── data/                  # 草稿箱等本地数据，继续不入库
    ├── local-utils/               # 本机小工具。网页在 apps/utils，Expo 就在这个目录
    │   ├── App.tsx                # 手机入口
    │   └── tools/                 # cidr、floor-area、sign、sz-map（各含 web/ 与 app/ 页面）
    ├── other/                     # 本机杂项，不进站点构建
    │   └── self_check/            # macOS 电脑自检
    ├── office-engine/             # Rust 桌面引擎，Cargo workspace
    │   ├── crates/
    │   │   ├── word/
    │   │   ├── excel/
    │   │   ├── ppt/
    │   │   └── office/
    │   ├── Cargo.toml
    │   └── Cargo.lock
    └── code-review/               # 自用代码审查 CLI，不进站点构建
        ├── src/
        └── docs/
```

`products/wechat-account-article/cli` 的 `workspaceRoot()` 指到产品目录，再去读 `collections/`。阅读页是站点子应用 `apps/poetry`，开发时从产品目录读同一份文稿。`products/local-utils/metro.config.js` 的监听目录指到仓库根，因为依赖装在根上的 `node_modules`。

## 三个产品怎么交付

| 产品 | 本机 | 对外发布 | 不做什么 |
| --- | --- | --- | --- |
| wechat-account-article | `cli` + `web` 一起跑，页面只访问本机接口，由接口去调公众号。密钥留在 `cli/.env` | 阅读页是 `apps/poetry`，菜单「诗词赏析」，跟站点一起构建并部署到 Workers。文稿在产品目录 `collections/` | 不把 AppSecret 放到页面或站点后端。本机工作台不进站点 `dist/` |
| local-utils | 网页是 `apps/utils` 里的四个路由，跟站点一起构建。手机端就在 `products/local-utils`，用 Expo 打安卓包，产物在 `products/local-utils/version/`（已 gitignore） | 网页随站点部署。安卓包自己安装 | 不单独做一套网页壳 |
| office-engine | 在产品目录 `cargo build --release -p office-app`，或沿用现在的 `pnpm start` | 无。二进制自己留着用。Cargo 已设 `publish = false` | 不进 pnpm workspace，不参与 `pnpm build` |
| code-review | 仓库根执行 `pnpm review` | 无。给自己的 GitHub / Gitee 仓库用 | 不进站点 `dist/`，不参与 Cloudflare 部署 |

## 包管理

根 `pnpm-workspace.yaml` 用明确路径挂上产品包，避免 `products/**` 把文稿、Rust 源码和空目录扫进去：

```yaml
packages:
  - apps/*
  - backend/*
  - packages/*
  - products/wechat-account-article/cli
  - products/wechat-account-article/web
  - products/local-utils
  - products/local-utils/tools/*
  - products/code-review
```

全仓只保留这一份 workspace 和一份 `pnpm-lock.yaml`。两个产品自己的 `pnpm-workspace.yaml` 和 lockfile 在合并时删掉，依赖重新安装。

`office-engine` 不注册成 pnpm 包。它的 `package.json` 只是转调 `scripts/start.sh`。根上可以加一条脚本 `pnpm --dir products/office-engine start`。Cargo workspace 留在 `products/office-engine/Cargo.toml`，成员路径 `crates/...` 不用改。仓库根不放 `Cargo.toml`，站点的安装和 CI 不去编 Rust。

包名维持现状，和站点共享包错开：

- 站点：`@packages/*`
- 公众号：`@wechat-oa/cli`、`@wechat-oa/web`。阅读页包名是站点里的 `poetry`
- 本地工具：`@local/app`、`@local/*`。网页包名是站点里的 `utils`

根脚本继续只构建站点。产品用单独命令：

| 命令                      | 作用                                                    |
| ------------------------- | ------------------------------------------------------- |
| `pnpm build` / `pnpm dev` | 仍是 `apps/*`                                           |
| `pnpm dev:wechat`         | 公众号本机接口 + 工作台，工作台在 http://127.0.0.1:5173 |
| `pnpm wechat -- …`        | 公众号命令行                                            |
| `pnpm --filter utils dev` | 工具箱网页，含 local-utils 的四个工具                   |
| `pnpm start:office`       | 编译并打开 Office                                       |

`turbo.json` 的 `build` 任务可以继续存在。产品包即使带 `build` 脚本，只要根脚本的 filter 停在 `./apps/*`，就不会写进站点 `dist/`。部署工作流同样只扫描 `apps/*`。

## 前后端怎么分

站点面和产品面各管各的后端。

- 站点接口、定时机器人、OpenAPI 契约：`backend/` + `api/` + `packages/openapi`。线上跟着 Cloudflare 走。
- 某个产品自己的服务：放在 `products/<名字>/` 里它已经在用的目录，例如公众号的 `cli/`。和站点的 `backend/` 不混。
- 只在产品内部用的源码直接放在产品目录里。要给站点和其他产品一起用的库，再提升到根 `packages/`。

公众号的本机接口在 `products/wechat-account-article/cli`。它不是对外服务，密钥和草稿数据都在本机。阅读页不调用这个接口。以后如果要做成可部署的服务，再在 `products/wechat-account-article/backend/` 里新建。local-utils 有服务端代码时再在 `products/local-utils/backend/` 新建，现在不预建。

以后再并仓库时：

```text
products/<name>/
  web/ 或 apps/      # 这个产品的前端
  backend/           # 这个产品的后端；没有就先不建
  docs/
```

语言可以不同。Office 这种 Rust 产品用 `crates/` + 自己的 `Cargo.toml`，规则一样：整仓在 `products/` 下，自己出包。

若新仓库其实是站点的一个页面，就走现有的 `pnpm micro-app:create`，放进 `apps/<name>`，接口进 `backend/` 和 `api/`。

## 合并时会碰到的几件事

这些留到真正搬目录时处理，不影响上面的摆法。

1. **用 `git subtree` 把历史带进来**，前缀就是 `products/<名字>`。`node_modules`、`dist`、`target`、`.pnpm-store`、`version/`、`.env` 不进仓库。公众号的 `data/` 继续忽略。
2. **TypeScript 版本**。本仓根上把 `typescript` 锁在 `~6.0.3`。local-utils 原来是 5.9，迁入后以根 overrides 为准。
3. **pnpm 链接方式**。本仓用默认的隔离 `node_modules`，没有沿用 local-utils 的 `node-linker=hoisted`。`products/local-utils/metro.config.js` 已把 `watchFolders` 和 `nodeModulesPaths` 指到仓库根，并打开 symlink。
4. **格式化范围**。根上的 oxfmt 会扫到新产品。`collections/` 里的文稿、`crates/` 里的 Rust、构建产物要排除，和公众号仓库现在「文稿不参与格式化」一致。
5. **密钥**。`products/wechat-account-article/cli/.env` 只留在本机。阅读页不读这个文件。`data/` 同样不入库。

## 已经迁入的

`local-utils` 的工具、手机端和文档在 `products/local-utils/`。网页不再单独做一个 `web/` 壳，四个工具挂在 `apps/utils` 的 `/utils/floor-area`、`/utils/sign`、`/utils/cidr`、`/utils/sz-map`。原来的股票持仓成本和 OpenAPI 说明还在这个子应用里。

公众号的命令行和工作台在 `products/wechat-account-article/`。阅读页是 `apps/poetry`，站点菜单「诗词赏析」，路径 `/poetry`，跟站点一起发到 Workers。撰写文稿的技能在 `.cursor/skills/` 下的 `songci300-article`、`songsi300-article`、`yuanci100-article`、`yuanshi100-article`、`yuanqu300-article`。

本机电脑自检在 `products/other/self_check/`。它不进 pnpm workspace，也不参与站点构建。

Office 引擎在 `products/office-engine/`。Cargo workspace 留在这个目录，不进 pnpm workspace，不参与 `pnpm build`。仓库根执行 `pnpm start:office`。行数检查技能在 `.cursor/skills/rust-file-size`。源目录没有 git 历史，这次是按文件拷进来的，`target/` 没有带进来。
