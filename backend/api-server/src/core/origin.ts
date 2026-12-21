/** 浏览器跨域来源：GitHub Pages、Workers、本机，以及环境变量里的额外 Origin。 */
import { getCorsAllowedOriginsExtra } from './env.ts';

export function corsReflectOrigin(origin: string): string | undefined {
  if (!origin?.trim()) return undefined;
  try {
    const u = new URL(origin);
    if (getCorsAllowedOriginsExtra().includes(origin)) return origin;
    if (u.protocol === 'https:') {
      if (u.hostname === 'promise-zb.github.io' || u.hostname === 'promisezhangbo.github.io') return origin;
      if (u.hostname.endsWith('.workers.dev') || u.hostname === 'workers.dev') return origin;
    }
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') {
      if (u.protocol === 'http:' || u.protocol === 'https:') return origin;
    }
  } catch {
    /* ignore malformed origin */
  }
  return undefined;
}

/** Agent 对话只接受本站页面来源，避免任意 *.workers.dev 消耗服务端模型额度。 */
export function agentAllowedOrigin(origin: string): boolean {
  if (!corsReflectOrigin(origin)) return false;
  try {
    const host = new URL(origin).hostname;
    if (host === 'localhost' || host === '127.0.0.1') return true;
    if (host === 'promise-zb.github.io' || host === 'promisezhangbo.github.io') return true;
    if (host === 'private.promise-zb.workers.dev') return true;
    return getCorsAllowedOriginsExtra().includes(origin);
  } catch {
    return false;
  }
}
