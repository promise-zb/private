# 独立产品并入当前仓库

这是目录方案，代码先不动。三个仓库按「怎么交付」放进 `products/`，现有站点继续留在 `apps/`、`packages/`、`backend/`、`api/`。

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
    ├── wechat-account-article/    # 公众号：本机上传 + 阅读站单独发布
    │   ├── apps/
    │   │   ├── cli/               # 本机接口，持有 AppSecret
    │   │   ├── web/               # 本机工作台
    │   │   └── reader/            # 阅读站，Netlify 单独发布
    │   ├── collections/           # 文稿和封面，阅读站构建时从这里读
    │   └── data/                  # 草稿箱等本地数据，继续不入库
    ├── local-utils/               # 本机小工具，网页和安卓包自己出
    │   ├── web/
    │   ├── app/                   # Expo
    │   ├── tools/                 # cidr、floor-area、sign、sz-map
    │   ├── packages/              # 只在这个产品内共享
    │   ├── backend/               # 预留，目前只有 .gitkeep
    │   └── utils/wasm/
    └── office-engine/             # Rust 桌面引擎，Cargo workspace
        ├── crates/
        │   ├── word/
        │   ├── excel/
        │   ├── ppt/
        │   └── office/
        ├── Cargo.toml
        └── Cargo.lock
```

`apps/cli` 的 `workspaceRoot()`、阅读站 `vite.config.ts` 都是从 `apps/<name>` 往上两级找到产品根，再去读 `collections/`。`local-utils/app/metro.config.js` 把 workspace 根设成 `app/` 的上一级。前缀改成 `products/<名字>/` 之后，这几处相对路径仍然指向产品自己的根，目录层级不用为它们改。

## 三个产品怎么交付

| 产品 | 本机 | 对外发布 | 不做什么 |
| --- | --- | --- | --- |
| wechat-account-article | `cli` + `web` 一起跑，页面只访问本机接口，由接口去调公众号。密钥留在 `apps/cli/.env` | 只发布 `apps/reader`。文稿在本地 `collections/`，构建时打进阅读站 | 不进站点 `dist/`，不注册成 qiankun 子应用，不把 AppSecret 放到页面或站点后端 |
| local-utils | `web` 本地打开，`app` 用 Expo 打安卓包，产物仍在该产品的 `version/`（已 gitignore） | 无。自己安装、自己打开 | 不进 Cloudflare，不挂到站点菜单 |
| office-engine | 在产品目录 `cargo build --release -p office-app`，或沿用现在的 `pnpm start` | 无。二进制自己留着用。Cargo 已设 `publish = false` | 不进 pnpm workspace，不参与 `pnpm build` |

阅读站的 Netlify 配置跟着产品走：base 设为 `products/wechat-account-article`，构建命令仍是 `pnpm --filter @wechat-oa/reader build`，发布目录仍是 `apps/reader/dist`。`collections/` 继续放在产品根，由阅读站插件拷进构建产物。

## 包管理

根 `pnpm-workspace.yaml` 用明确路径挂上两个前端产品，避免 `products/**` 把文稿、Rust 源码和空目录扫进去：

```yaml
packages:
  - apps/*
  - backend/*
  - packages/*
  - products/wechat-account-article/apps/*
  - products/local-utils/web
  - products/local-utils/app
  - products/local-utils/packages/*
  - products/local-utils/tools/*
```

全仓只保留这一份 workspace 和一份 `pnpm-lock.yaml`。两个产品自己的 `pnpm-workspace.yaml` 和 lockfile 在合并时删掉，依赖重新安装。

`office-engine` 不注册成 pnpm 包。它的 `package.json` 只是转调 `scripts/start.sh`。根上可以加一条脚本 `pnpm --dir products/office-engine start`。Cargo workspace 留在 `products/office-engine/Cargo.toml`，成员路径 `crates/...` 不用改。仓库根不放 `Cargo.toml`，站点的安装和 CI 不去编 Rust。

包名维持现状，和站点共享包错开：

- 站点：`@packages/*`
- 公众号：`@wechat-oa/cli`、`@wechat-oa/web`、`@wechat-oa/reader`
- 本地工具：`@local/web`、`@local/app`、`@local/*`

根脚本继续只构建站点。产品用单独命令：

| 命令 | 作用 |
| --- | --- |
| `pnpm build` / `pnpm dev` | 仍是 `apps/*` |
| `pnpm dev:wechat` | 公众号本机接口 + 工作台 |
| `pnpm dev:wechat-reader` / `pnpm build:wechat-reader` | 阅读站 |
| `pnpm dev:local-utils` / `pnpm build:local-utils` | 本地工具网页 |
| `pnpm start:office` | 编译并打开 Office |

`turbo.json` 的 `build` 任务可以继续存在。产品包即使带 `build` 脚本，只要根脚本的 filter 停在 `./apps/*`，就不会写进站点 `dist/`。部署工作流同样只扫描 `apps/*`。

## 前后端怎么分

站点面和产品面各管各的后端。

- 站点接口、定时机器人、OpenAPI 契约：`backend/` + `api/` + `packages/openapi`。线上跟着 Cloudflare 走。
- 某个产品自己的服务：放在 `products/<名字>/backend/`（或它已经在用的 `apps/cli` 这类目录）。和站点的 `backend/` 不混。
- 只在产品内部复用的库：放在 `products/<名字>/packages/`。要给站点和其他产品一起用的库，再提升到根 `packages/`。

公众号现在的本机接口就是 `apps/cli`，合并后仍放这里。它不是对外服务，密钥和草稿数据都在本机。以后如果要做成可部署的服务，再在 `products/wechat-account-article/backend/` 里新建，把调用公众号的逻辑从 cli 挪过去。`local-utils/backend` 先空着，有服务端代码再往里放。

以后再并仓库时：

```text
products/<name>/
  web/ 或 apps/      # 这个产品的前端
  backend/           # 这个产品的后端；没有就先不建
  packages/          # 只在这个产品内共享；没有就先不建
  docs/
```

语言可以不同。Office 这种 Rust 产品用 `crates/` + 自己的 `Cargo.toml`，规则一样：整仓在 `products/` 下，自己出包。

若新仓库其实是站点的一个页面，就走现有的 `pnpm micro-app:create`，放进 `apps/<name>`，接口进 `backend/` 和 `api/`。

## 合并时会碰到的几件事

这些留到真正搬目录时处理，不影响上面的摆法。

1. **用 `git subtree` 把历史带进来**，前缀就是 `products/<名字>`。`node_modules`、`dist`、`target`、`.pnpm-store`、`version/`、`.env` 不进仓库。公众号的 `data/` 继续忽略。
2. **TypeScript 版本**。本仓根上把 `typescript` 锁在 `~6.0.3`，`local-utils` 现在是 5.9。并进来之后以根 overrides 为准，先在这两个产品上跑一遍 typecheck。
3. **pnpm 链接方式**。本仓用默认的隔离 `node_modules`。`local-utils` 的 `.npmrc` 是 `node-linker=hoisted`，Metro 只监听产品根的 `node_modules`。并进来后依赖会提到仓库根，要改 `app/metro.config.js` 的 `watchFolders` 和 `nodeModulesPaths`，让 Expo 能解析到根上的包。
4. **格式化范围**。根上的 oxfmt 会扫到新产品。`collections/` 里的文稿、`crates/` 里的 Rust、构建产物要排除，和公众号仓库现在「文稿不参与格式化」一致。
5. **密钥**。`products/wechat-account-article/apps/cli/.env` 只留在本机。阅读站构建不读这个文件。

## 这次不做的事

不搬目录，不改 `pnpm-workspace.yaml`，不改部署，不改三个仓库里的代码。上面的脚本名和 Netlify base 也等真的合并时再加。
