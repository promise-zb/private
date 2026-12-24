/** 与 backend/README.md、api-server/README.md 同步（控制台展示用） */

export const API_SERVER_PROD_URL = 'https://api-server.promise-zb.workers.dev';
export const API_SERVER_SPEC = 'api/api-server.yaml';

export const BACKEND_INTRO = [
  '后端在 backend/。api-server 用 Deno + Hono + Neon 提供业务接口，生产跑在 Cloudflare Workers；bot-server 负责企业微信定时通知。契约在 api/api-server.yaml，前端通过 @packages/openapi 生成的 OpenApiApiServer 调用。',
  '没有 DATABASE_URL 时，api-server 用内存占位数据，方便本地无库开发。连库时把连接串写在 backend/api-server/.env.local。建表脚本在 sql/console/，运行时不会自动建表。',
  'pnpm dev 只启动 apps/console/* 微前端。api-server 要另开命令：pnpm --filter api-server dev 或 dev:db。',
] as const;

export const BACKEND_DIR_TREE = `backend/
├── api-server/                 # 业务接口，生产为 Cloudflare Workers
│   ├── src/
│   │   ├── main.ts             # 本地 Deno 入口
│   │   ├── worker.ts           # Workers 入口（Hyperdrive → DATABASE_URL）
│   │   ├── app.ts              # CORS、路由挂载
│   │   ├── core/               # env、runtime-env、db、http、validate、pagination、origin
│   │   ├── blog/               # Blog 路由 + store
│   │   ├── stock/              # Stock 路由 + store + price
│   │   ├── visit/              # 访问次数 + IP + 城市
│   │   ├── admin/              # 登录校验与访客列表
│   │   ├── agent/              # 门牌与 Grok 流式代理
│   │   └── system/             # /health 等
│   ├── sql/console/            # 在 Neon SQL 编辑器手动执行的 DDL
│   ├── tools/                  # 本地调试（如 inspect-stock-table.ts）
│   ├── deno.json               # deno task dev / dev:db
│   ├── wrangler.jsonc          # Workers 名称、Hyperdrive、Agent 限流
│   └── .env.example            # 复制为 .env.local → DATABASE_URL
└── bot-server/                 # 企业微信定时通知，Cron Triggers`;

export type BackendCommandRow = {
  where: string;
  command: string;
  desc: string;
};

export const BACKEND_COMMANDS: BackendCommandRow[] = [
  {
    where: '仓库根',
    command: 'pnpm --filter api-server dev',
    desc: '无 DATABASE_URL：内存数据',
  },
  {
    where: '仓库根',
    command: 'pnpm --filter api-server dev:db',
    desc: '读取 backend/api-server/.env.local',
  },
  {
    where: 'backend/api-server',
    command: 'deno task dev:db',
    desc: '同上，在包目录内执行',
  },
  {
    where: 'backend/api-server',
    command: 'deno run --allow-net --allow-env --env-file=.env.local tools/inspect-stock-table.ts',
    desc: '查看 stock 表结构与样例行',
  },
];

export const BACKEND_API_ROWS = [
  { module: 'Blog', routes: 'GET /getBlogList · GET /getBlog · POST /updateBlogName', table: 'blogs（BLOG_TABLE）' },
  {
    module: 'Stock',
    routes: 'GET /getStockList · GET /getStock · POST /createStock · POST /deleteStock',
    table: 'stock（STOCK_TABLE）',
  },
  {
    module: 'Visit',
    routes: 'GET /getVisitTotal · POST /recordVisit · POST /recordAppView',
    table: 'visit_total（VISIT_TOTAL_TABLE）、visit_ip（VISIT_IP_TABLE，含 city、apps）',
  },
  {
    module: 'Admin',
    routes: 'POST /admin/login · GET /admin/visitors · POST /admin/visitors/city',
    table: '登录不入库；列表读 visit_total / visit_ip',
  },
  {
    module: 'Agent',
    routes: 'GET /agent/gate · POST /agent/chat',
    table: '不入库；服务端用 XAI_API_KEY 代理 grok-4.7',
  },
  { module: 'System', routes: 'GET / · GET /health', table: '—' },
] as const;

export const BACKEND_ENV_ROWS = [
  { name: 'DATABASE_URL', desc: 'PostgreSQL 连接串；本地写在 .env.local，生产由 Hyperdrive 注入' },
  { name: 'BLOG_TABLE', desc: '可选，默认 blogs' },
  { name: 'STOCK_TABLE', desc: '可选，默认 stock' },
  { name: 'VISIT_TOTAL_TABLE', desc: '可选，默认 visit_total；总数从 987 起' },
  { name: 'VISIT_IP_TABLE', desc: '可选，默认 visit_ip；按 IP 记次数' },
  { name: 'CORS_ALLOWED_ORIGINS', desc: '额外允许的浏览器 Origin（完整 URL）' },
  { name: 'XAI_API_KEY', desc: 'Grok API Key；只放服务端 .env.local 或 Workers Secret' },
] as const;
