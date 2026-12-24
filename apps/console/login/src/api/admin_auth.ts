import { OpenApiApiServer } from '@packages/openapi';

const apiServer = OpenApiApiServer({
  BASE: import.meta.env.VITE_API_SERVER_BASE?.trim() || 'https://api-server.promise-zb.workers.dev',
  errorHandling: { reporter: () => {}, debounceMs: 200 },
});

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

function apiMessage(result: unknown): string | undefined {
  const body = result as {
    data?: { message?: unknown };
    error?: { message?: unknown };
    response?: { data?: { message?: unknown } };
  };
  const message = body.data?.message ?? body.error?.message ?? body.response?.data?.message;
  return typeof message === 'string' && message.trim() ? message : undefined;
}

export async function adminLogin(username: string, password: string): Promise<string> {
  const response = await apiServer.adminLogin({ body: { username, password } });
  if (response.data?.token) return response.data.token;
  throw new Error(apiMessage(response) || '登录失败');
}
