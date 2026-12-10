/** PostgreSQL 连接。无连接串时业务 store 使用内存数据。Worker 每个请求单独建连，Deno 复用单例。 */
import postgres from "postgres";
import { getDatabaseUrl, getRuntimeName } from "./env.ts";
import { currentRequestScope } from "./runtime-env.ts";

export type SqlClient = ReturnType<typeof postgres>;

let sqlClient: SqlClient | null = null;

export function getSql(): SqlClient | null {
  const url = getDatabaseUrl();
  if (!url) return null;

  const scope = currentRequestScope();
  if (scope) {
    if (!scope.sql) {
      scope.sql = postgres(url, {
        max: 5,
        fetch_types: false,
        prepare: getRuntimeName() !== "cloudflare-workers",
      });
    }
    return scope.sql as SqlClient;
  }

  if (!sqlClient) {
    sqlClient = postgres(url, { max: 1, idle_timeout: 20, connect_timeout: 15 });
  }
  return sqlClient;
}

/** 引用已校验的表名（仅 `[a-zA-Z0-9_-]+`）。 */
export function quoteTable(name: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) throw new Error(`Invalid table name: ${name}`);
  return `"${name}"`;
}
