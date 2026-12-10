/** 环境变量：数据库连接、CORS 扩展、各业务表名。Worker 从请求绑定读，Deno 从 `Deno.env` 读。 */
import { readEnv } from "./runtime-env.ts";

export function getRuntimeName(): "cloudflare-workers" | "deno" {
  return readEnv("RUNTIME") === "cloudflare-workers" ? "cloudflare-workers" : "deno";
}

export function getCorsAllowedOriginsExtra(): readonly string[] {
  const raw = readEnv("CORS_ALLOWED_ORIGINS");
  if (!raw.length) return [];
  return raw.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
}

/** 非空则连 PostgreSQL。Worker 里是 Hyperdrive 给的连接串，Deno 里是 `DATABASE_URL`。 */
export function getDatabaseUrl(): string | undefined {
  const raw = readEnv("DATABASE_URL");
  return raw.length > 0 ? raw : undefined;
}

export function getBlogTableName(): string {
  const raw = readEnv("BLOG_TABLE");
  return raw.length > 0 ? raw : "blogs";
}

export function getStockTableName(): string {
  const raw = readEnv("STOCK_TABLE");
  return raw.length > 0 ? raw : "stock";
}

export function getVisitTotalTableName(): string {
  const raw = readEnv("VISIT_TOTAL_TABLE");
  return raw.length > 0 ? raw : "visit_total";
}

export function getVisitIpTableName(): string {
  const raw = readEnv("VISIT_IP_TABLE");
  return raw.length > 0 ? raw : "visit_ip";
}

export function readServerEnv(name: string): string {
  return readEnv(name);
}
