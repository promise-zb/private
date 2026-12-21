/**
 * 请求级环境变量。
 * Worker 每次请求用 AsyncLocalStorage 写入；Deno 本地不写入，回退到 `Deno.env`。
 */
import { AsyncLocalStorage } from 'node:async_hooks';

export type RequestSql = {
  end(options?: { timeout?: number }): Promise<void>;
};

export type AgentRateLimit = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

type RequestScope = {
  env: Readonly<Record<string, string | undefined>>;
  sql: RequestSql | null;
  agentRateLimit: AgentRateLimit | null;
};

const requestScope = new AsyncLocalStorage<RequestScope>();

export function runWithEnv<T>(
  env: Readonly<Record<string, string | undefined>>,
  fn: () => T,
  extra?: { agentRateLimit?: AgentRateLimit },
): T {
  return requestScope.run({ env, sql: null, agentRateLimit: extra?.agentRateLimit ?? null }, fn);
}

export function currentRequestScope(): RequestScope | undefined {
  return requestScope.getStore();
}

export function readEnv(name: string): string {
  const fromRequest = requestScope.getStore()?.env[name]?.trim() ?? '';
  if (fromRequest.length > 0) return fromRequest;
  if (typeof Deno !== 'undefined') {
    return Deno.env.get(name)?.trim() ?? '';
  }
  return '';
}
