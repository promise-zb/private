const API_BASE =
  import.meta.env.VITE_API_SERVER_BASE?.trim() || 'https://api-server.promise-zhangbo-3ce.workers.dev';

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

export function saveAdminToken(token: string, remember: boolean) {
  sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  if (remember) localStorage.setItem(ADMIN_TOKEN_KEY, token);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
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
  return body;
}

export async function adminLogin(username: string, password: string): Promise<string> {
  const response = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const body = (await response.json().catch(() => null)) as { token?: string; message?: string } | null;
  if (!response.ok || !body?.token) {
    throw new Error(body?.message || '用户名或密码错误');
  }
  return body.token;
}
