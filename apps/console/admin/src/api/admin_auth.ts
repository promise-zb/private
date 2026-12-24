import { OpenApiApiServer } from '@packages/openapi';
import type { VisitorList, VisitorRow } from '@packages/openapi/api-server-gen-types';

export type { VisitorList, VisitorRow };

const apiServer = OpenApiApiServer({
  BASE: import.meta.env.VITE_API_SERVER_BASE?.trim() || 'https://api-server.promise-zb.workers.dev',
  errorHandling: { reporter: () => {}, debounceMs: 200 },
});

/** 与登录子应用写入的是同一把登录态。 */
export const ADMIN_TOKEN_KEY = 'promise-admin-token';

export function readAdminToken(): string {
  try {
    const sessionToken = sessionStorage.getItem(ADMIN_TOKEN_KEY);
    if (sessionToken) return sessionToken;
    const persisted = localStorage.getItem(ADMIN_TOKEN_KEY);
    if (!persisted) return '';
    sessionStorage.setItem(ADMIN_TOKEN_KEY, persisted);
    return persisted;
  } catch {
    return '';
  }
}

export function clearAdminToken() {
  try {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    /* 隐私模式 */
  }
}

function apiStatus(result: unknown): number | undefined {
  const body = result as { status?: number; response?: { status?: number } };
  return body.response?.status ?? body.status;
}

function apiUnauthorized(result: unknown): boolean {
  if (apiStatus(result) === 401) return true;
  const body = result as {
    data?: { error?: unknown };
    error?: { error?: unknown };
    response?: { data?: { error?: unknown } };
  };
  return (
    body.data?.error === 'unauthorized' ||
    body.error?.error === 'unauthorized' ||
    body.response?.data?.error === 'unauthorized'
  );
}

function apiMessage(result: unknown): string | undefined {
  const body = result as {
    data?: { message?: unknown };
    error?: { message?: unknown };
    response?: { data?: { message?: unknown } };
  };
  const message = body.data?.message ?? body.error?.message ?? body.response?.data?.message;
  return typeof message === 'string' && message.trim() ? message : undefined;
}

function normalizeVisitor(row: VisitorRow): VisitorRow {
  return {
    ...row,
    city: row.city ?? null,
    apps: row.apps ?? null,
    first_seen_at: row.first_seen_at ?? null,
    last_seen_at: row.last_seen_at ?? null,
  };
}

export async function fetchVisitors(token: string): Promise<VisitorList> {
  const response = await apiServer.adminVisitors({
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.data?.visitors) {
    return {
      ...response.data,
      visitors: response.data.visitors.map(normalizeVisitor),
    };
  }
  if (apiUnauthorized(response)) {
    clearAdminToken();
    throw new Error('unauthorized');
  }
  throw new Error(apiMessage(response) || '访客列表加载失败');
}

export async function refreshVisitorCity(token: string, ip: string): Promise<VisitorRow> {
  const response = await apiServer.refreshVisitorCity({
    headers: { Authorization: `Bearer ${token}` },
    body: { ip },
  });
  if (response.data?.ip) return normalizeVisitor(response.data);
  if (apiUnauthorized(response)) {
    clearAdminToken();
    throw new Error('unauthorized');
  }
  throw new Error(apiMessage(response) || '城市更新失败');
}
