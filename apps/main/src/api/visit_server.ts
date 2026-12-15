import { OpenApiApiServer } from '@packages/openapi';
import type { VisitTotal } from '@packages/openapi/api-server-gen-types';

/** 与 visit_total 种子、无库时的内存初值一致。接口失败时首页也显示这个数。 */
export const VISIT_TOTAL_BASELINE = 987;

const visitApi = OpenApiApiServer({
  BASE: import.meta.env.VITE_API_SERVER_BASE?.trim() || 'https://api-server.promise-zb.workers.dev',
  errorHandling: { reporter: () => {}, debounceMs: 200 },
});

function readTotal(data: VisitTotal | null | undefined): number {
  const n = data?.total;
  return typeof n === 'number' && Number.isFinite(n) ? n : VISIT_TOTAL_BASELINE;
}

/** GET /getVisitTotal — 只读，不计数。 */
export async function getVisitTotal(): Promise<number> {
  const response = await visitApi.getVisitTotal();
  return readTotal(response.data);
}

/** POST /recordVisit — 服务端按 IP 累加，返回新的总数。 */
export async function recordVisit(): Promise<number> {
  const response = await visitApi.recordVisit();
  return readTotal(response.data);
}

/** POST /recordAppView — 只给已有访问记录补上查看过的应用，不增加次数。 */
export async function recordAppView(app: string): Promise<boolean> {
  const response = await visitApi.recordAppView({ body: { app } });
  return response.data?.recorded === true;
}
