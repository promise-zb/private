/** 从反向代理头解析客户端 IP。不读请求体。 */
import type { Context } from 'hono';

const MAX_LEN = 64;

function clean(raw: string | undefined): string | undefined {
  const ip = raw?.trim() ?? '';
  if (!ip || ip.length > MAX_LEN || /[\s,]/.test(ip)) return undefined;
  return ip;
}

/**
 * 优先 `cf-connecting-ip`、`x-real-ip`。
 * 否则取 `x-forwarded-for` 最右侧一跳（平台追加的客户端地址）。
 */
export function clientIp(c: Context): string {
  const cf = clean(c.req.header('cf-connecting-ip'));
  if (cf) return cf;
  const real = clean(c.req.header('x-real-ip'));
  if (real) return real;
  const forwarded = c.req.header('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const last = clean(parts[parts.length - 1]);
    if (last) return last;
  }
  return 'unknown';
}
