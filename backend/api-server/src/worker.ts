/**
 * Cloudflare Workers 入口。本地 Deno 仍走 `src/main.ts`。
 * 数据库走 Hyperdrive 绑定 `HYPERDRIVE`，不把连接串写进仓库。
 */
import { app } from './app.ts';
import { currentRequestScope, runWithEnv } from './core/runtime-env.ts';

interface HyperdriveBinding {
  connectionString: string;
}

interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

interface WorkerBindings {
  HYPERDRIVE?: HyperdriveBinding;
  AGENT_RATE_LIMITER?: RateLimitBinding;
  CORS_ALLOWED_ORIGINS?: string;
  BLOG_TABLE?: string;
  STOCK_TABLE?: string;
  VISIT_TOTAL_TABLE?: string;
  VISIT_IP_TABLE?: string;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_TOKEN_SECRET?: string;
  XAI_API_KEY?: string;
}

interface WorkerContext {
  waitUntil(promise: Promise<unknown>): void;
}

function bindingsToEnv(env: WorkerBindings): Record<string, string | undefined> {
  return {
    RUNTIME: 'cloudflare-workers',
    DATABASE_URL: env.HYPERDRIVE?.connectionString,
    CORS_ALLOWED_ORIGINS: env.CORS_ALLOWED_ORIGINS,
    BLOG_TABLE: env.BLOG_TABLE,
    STOCK_TABLE: env.STOCK_TABLE,
    VISIT_TOTAL_TABLE: env.VISIT_TOTAL_TABLE,
    VISIT_IP_TABLE: env.VISIT_IP_TABLE,
    ADMIN_USERNAME: env.ADMIN_USERNAME,
    ADMIN_PASSWORD: env.ADMIN_PASSWORD,
    ADMIN_TOKEN_SECRET: env.ADMIN_TOKEN_SECRET,
    XAI_API_KEY: env.XAI_API_KEY,
  };
}

const worker = {
  async fetch(request: Request, env: WorkerBindings, ctx: WorkerContext): Promise<Response> {
    return runWithEnv(
      bindingsToEnv(env),
      async () => {
        try {
          return await app.fetch(request);
        } finally {
          const sql = currentRequestScope()?.sql;
          if (sql) ctx.waitUntil(sql.end({ timeout: 5 }));
        }
      },
      { agentRateLimit: env.AGENT_RATE_LIMITER },
    );
  },
};

export default worker;
