const API_BASE =
  import.meta.env.VITE_API_SERVER_BASE?.trim() || 'https://api-server.promise-zb.workers.dev';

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

export type VisitorRow = {
  ip: string;
  city: string | null;
  hit_count: number;
  apps: string[] | null;
  first_seen_at: string | null;
  last_seen_at: string | null;
};

export type VisitorList = {
  total: number;
  ip_count: number;
  visitors: VisitorRow[];
};

export async function fetchVisitors(token: string): Promise<VisitorList> {
  const response = await fetch(`${API_BASE}/admin/visitors`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401) {
    clearAdminToken();
    throw new Error('unauthorized');
  }
  const body = (await response.json().catch(() => null)) as (VisitorList & { message?: string }) | null;
  if (!response.ok || !body) {
    throw new Error(body?.message || '访客列表加载失败');
  }
  return {
    ...body,
    visitors: body.visitors.map((row) => ({ ...row, apps: row.apps ?? null })),
  };
}

export async function refreshVisitorCity(token: string, ip: string): Promise<VisitorRow> {
  const response = await fetch(`${API_BASE}/admin/visitors/city`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ip }),
  });
  if (response.status === 401) {
    clearAdminToken();
    throw new Error('unauthorized');
  }
  const body = (await response.json().catch(() => null)) as (VisitorRow & { message?: string }) | null;
  if (!response.ok || !body?.ip) {
    throw new Error(body?.message || '城市更新失败');
  }
  return { ...body, apps: body.apps ?? null };
}
