import { OpenApiApiServer } from '@packages/openapi';
import type { VisitTotal } from '@packages/openapi/api-server-gen-types';

/** 与 visit_total 种子、无库时的内存初值一致；record_site_visit 捕获异常后保留 snapshot。 */
export const VISIT_TOTAL_BASELINE = 987;

const visitApi = OpenApiApiServer({
  BASE: import.meta.env.VITE_API_SERVER_BASE?.trim() || 'https://api-server.promise-zb.workers.dev',
  errorHandling: { reporter: () => {}, debounceMs: 200 },
});

function apiMessage(result: unknown): string | undefined {
  const body = result as { error?: { message?: unknown }; response?: { data?: { message?: unknown } } };
  const message = body.error?.message ?? body.response?.data?.message;
  return typeof message === 'string' && message.trim() ? message : undefined;
}

function readTotal(result: { data?: VisitTotal | null }): number {
  const n = result.data?.total;
  if (typeof n === 'number' && Number.isFinite(n)) return n;
  throw new Error(apiMessage(result) || '访问统计加载失败');
}

/** GET /getVisitTotal — 只读，不计数。 */
export async function getVisitTotal(): Promise<number> {
  return readTotal(await visitApi.getVisitTotal());
}

/** POST /recordVisit — 服务端按 IP 累加，返回新的总数。 */
export async function recordVisit(): Promise<number> {
  return readTotal(await visitApi.recordVisit());
}

/** POST /recordAppView — 只给已有访问记录补上查看过的应用，不增加次数。 */
export async function recordAppView(app: string): Promise<boolean> {
  const response = await visitApi.recordAppView({ body: { app } });
  return response.data?.recorded === true;
}
