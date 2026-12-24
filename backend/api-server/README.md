# api-server

Deno + TypeScript + [Hono](https://hono.dev/)。本地用 Deno 启动；生产在 Cloudflare Workers，数据库是 Neon，经 Hyperdrive 连接。OpenAPI：`api/api-server.yaml`。

## 命令

```bash
pnpm --filter api-server dev       # 无库：内存占位数据
pnpm --filter api-server dev:db    # 读 .env.local 中的 DATABASE_URL
pnpm --filter api-server build     # deno check
```

本地默认监听 `http://localhost:8000`。

```bash
# 在 backend/api-server 目录
deno task dev
deno task dev:db
```

本地查看 stock 表结构（需 `DATABASE_URL`）：

```bash
deno run --allow-net --allow-env --env-file=.env.local tools/inspect-stock-table.ts
```

## 目录

| 路径            | 说明                                                |
| --------------- | --------------------------------------------------- |
| `src/main.ts`   | 本地 Deno 入口                                      |
| `src/worker.ts` | Cloudflare Workers 入口                             |
| `src/app.ts`    | CORS、日志、挂载子路由                              |
| `src/core/`     | `env` `db` `pagination` `http` `validate` `origin` `runtime-env` |
| `src/blog/`     | `routes.ts` + `store.ts`                            |
| `src/stock/`    | `routes.ts` + `store.ts` + `price.ts`（公式与舍入） |
| `src/visit/`    | `routes.ts` + `store.ts` + `ip.ts` + `geo.ts`（访问次数、IP、城市） |
| `src/admin/`    | `routes.ts` + `auth.ts`（登录与访客列表）           |
| `src/agent/`    | `routes.ts` + `gate.ts`（对话门牌与 Grok 流式代理） |
| `src/system/`   | `/`、`/health`、`/robots.txt`                       |
| `sql/console/`  | 在 Neon **SQL 编辑器**手动执行的迁移                |
| `tools/`        | 本地辅助脚本                                        |

## API

| 模块 | 路由 | 表（环境变量） |
| --- | --- | --- |
| Blog | `GET /getBlogList` `GET /getBlog` `POST /updateBlogName` | `blogs`（`BLOG_TABLE`） |
| Stock | `GET /getStockList` `GET /getStock` `POST /createStock` `POST /deleteStock` | `stock`（`STOCK_TABLE`） |
| Visit | `GET /getVisitTotal` `POST /recordVisit` `POST /recordAppView` | `visit_total`（`VISIT_TOTAL_TABLE`）、`visit_ip`（`VISIT_IP_TABLE`） |
| Admin | `POST /admin/login` `GET /admin/visitors` `POST /admin/visitors/city` | 登录不入库；访客列表读上面两张表 |
| Agent | `GET /agent/gate` `POST /agent/chat` | 不入库；服务端用 `XAI_API_KEY` 代理 Grok 4.7 流式对话。校验 Origin 和短期门牌，并按 IP 限流（每 IP 每分钟 30 次） |

前端通过 `VITE_API_SERVER_BASE` 指向本服务（生产默认 `https://api-server.promise-zb.workers.dev`）。

### stock 表字段

| 字段                                  | 类型          | 说明                            |
| ------------------------------------- | ------------- | ------------------------------- |
| `init_cost` / `add_cost` / `end_cost` | NUMERIC(18,3) | 价格，写入时向上取整到 3 位小数 |
| `init_num` / `add_num`                | integer       | 股数                            |
| `commission`                          | NUMERIC(10,2) | 佣金                            |

列类型仍为 **smallint** / **integer** 时，需在 `sql/console/` 执行对应迁移脚本（**不必改旧行数据**）：

1. `migrate-stock-price-to-numeric.sql`
2. 若曾为 4 位小数：`migrate-stock-price-numeric-4-to-3.sql`
3. 佣金改小数：`migrate-stock-commission-to-numeric.sql`

### 访问统计表

在 Neon 的 **SQL 编辑器**执行 `sql/console/create-visit-tables.sql`（整段一次）。运行时不会自动建表。

| 表            | 作用                                                                       |
| ------------- | -------------------------------------------------------------------------- |
| `visit_total` | 只保留 `id = 1` 一行，`total` 从 **987** 起，每次 `POST /recordVisit` 加 1 |
| `visit_ip`    | 每个客户端 IP 一行：`hit_count`、`city`、`apps`、`first_seen_at`、`last_seen_at` |

已有 `visit_ip`、只是没有城市列时，执行 `sql/console/migrate-visit-ip-add-city.sql`。没跑这条之前，计数仍可用，管理后台里的城市为空。已有表没有 `apps` 列时，执行 `sql/console/migrate-visit-ip-add-apps.sql`。没跑这条之前，计数仍可用，管理后台里「看过的应用」为空。

`GET /getVisitTotal` 只读总数，不计数。工作台不再展示这个数字，改在管理后台展示。无记录或无库时总数仍从 987 起。

`POST /admin/login` 只比对接口里的账号密码。`GET /admin/visitors` 和 `POST /admin/visitors/city` 要带登录返回的 `Authorization: Bearer`。

## 环境变量

复制 `.env.example` → `.env.local`：

- `DATABASE_URL` — PostgreSQL 连接串（必填才连库）
- `BLOG_TABLE` / `STOCK_TABLE` / `VISIT_TOTAL_TABLE` / `VISIT_IP_TABLE` — 可选，覆盖默认表名
- `ADMIN_USERNAME` / `ADMIN_PASSWORD` / `ADMIN_TOKEN_SECRET` — 可选，覆盖默认管理账号与令牌密钥
- `CORS_ALLOWED_ORIGINS` — 额外允许的浏览器 Origin
- `XAI_API_KEY` — Grok API Key。只放 `.env.local` 或 Workers Secret，不要写进前端。到 https://console.x.ai 的 API Keys 页创建，填在 api-server Worker 的「运行时变量和密钥」

## Cloudflare Workers

- 配置：`wrangler.jsonc`（Hyperdrive 绑定 `HYPERDRIVE`，Agent 限流绑定 `AGENT_RATE_LIMITER`）
- 入口：`src/worker.ts`
- 生产 URL：<https://api-server.promise-zb.workers.dev>
- Secret：`XAI_API_KEY`（Agent 对话）。这是 xAI 的 API Key，不是 Cloudflare 账号的 Global API Key
- 部署时 `ratelimits` 与 Worker 代码一起发布；缺少 `AGENT_RATE_LIMITER` 时 `/agent/gate` 与 `/agent/chat` 返回 503
- Agent 限流：生产与本地都是每个 IP 每分钟 30 次。轮换 `XAI_API_KEY` 后，尚未过期的对话门牌会全部失效
- 本地开发仍用上面的 `deno task`，不要卸 Deno
