/**
 * Cloudflare Workers 入口。本地 Deno 仍走 `src/main.ts` 的 Deno.cron。
 * 定时：北京时间 8:30（`30 0 * * *`）和 18:30（`30 10 * * *`），均为 UTC。
 */
import { runScheduledWecom } from "./business/wecom/index.ts";
import { app } from "./app.ts";
import { runWithEnv } from "./utils/runtime-env.ts";

interface WorkerBindings {
  WECOM_OFF_WORK_WEBHOOK_URL?: string;
  WECOM_ON_WORK_WEBHOOK_URL?: string;
  BOT_TRIGGER_TOKEN?: string;
  CORS_ALLOWED_ORIGINS?: string;
}

interface WorkerContext {
  waitUntil(promise: Promise<unknown>): void;
}

function bindingsToEnv(env: WorkerBindings): Record<string, string | undefined> {
  return {
    RUNTIME: "cloudflare-workers",
    WECOM_OFF_WORK_WEBHOOK_URL: env.WECOM_OFF_WORK_WEBHOOK_URL,
    WECOM_ON_WORK_WEBHOOK_URL: env.WECOM_ON_WORK_WEBHOOK_URL,
    BOT_TRIGGER_TOKEN: env.BOT_TRIGGER_TOKEN,
    CORS_ALLOWED_ORIGINS: env.CORS_ALLOWED_ORIGINS,
  };
}

const worker = {
  async fetch(request: Request, env: WorkerBindings): Promise<Response> {
    return runWithEnv(bindingsToEnv(env), () => app.fetch(request));
  },
  async scheduled(
    controller: { cron: string },
    env: WorkerBindings,
    ctx: WorkerContext,
  ): Promise<void> {
    ctx.waitUntil(runWithEnv(bindingsToEnv(env), () => runScheduledWecom(controller.cron)));
  },
};

export default worker;
