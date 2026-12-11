/** 与登录子应用写入的是同一把登录态。 */
const ADMIN_TOKEN_KEY = 'promise-admin-token';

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
