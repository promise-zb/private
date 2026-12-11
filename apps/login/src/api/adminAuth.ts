const API_BASE =
  import.meta.env.VITE_API_SERVER_BASE?.trim() || 'https://api-server.promise-zb.workers.dev';

/** 与管理后台、主应用读取的是同一把登录态。 */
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
