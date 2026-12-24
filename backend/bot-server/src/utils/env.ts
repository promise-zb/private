/** 全局环境变量（与各业务机器人无关的配置）。Worker 从请求绑定读，Deno 从 `Deno.env` 读。 */
import { readEnv } from './runtime-env.ts';

const DEFAULT_SERVER_PORT = 8787;

export function getRuntimeName(): 'cloudflare-workers' | 'deno' {
  return readEnv('RUNTIME') === 'cloudflare-workers' ? 'cloudflare-workers' : 'deno';
}

/** 本地 HTTP 端口；默认 8787，避免与常见 8000（uvicorn 等）冲突。 */
export function getServerPort(): number {
  const raw = readEnv('BOT_SERVER_PORT');
  if (!raw.length) return DEFAULT_SERVER_PORT;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`BOT_SERVER_PORT 无效: ${raw}`);
  }
  return port;
}

export function getCorsAllowedOriginsExtra(): readonly string[] {
  const raw = readEnv('CORS_ALLOWED_ORIGINS');
  if (!raw.length) return [];
  return raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
