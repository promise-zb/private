import { microAppsDev } from '@/utils/micro_apps_dev';
import { getVisitTotal, recordAppView, recordVisit, VISIT_TOTAL_BASELINE } from './visit_server';

const SESSION_KEY = 'site-visit-recorded';
const APP_NAMES = new Set<string>(microAppsDev.map((item) => item.name));
const notedApps = new Set<string>();

let snapshot = VISIT_TOTAL_BASELINE;
const listeners = new Set<(total: number) => void>();
let task: Promise<void> | null = null;

export function getVisitTotalSnapshot(): number {
  return snapshot;
}

export function subscribeVisitTotal(listener: (total: number) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function publish(total: number) {
  snapshot = total;
  listeners.forEach((listener) => listener(total));
}

function isLocalDevHost(): boolean {
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

function appName(segment: string): string | null {
  if (!segment || segment === 'home') return 'main';
  return APP_NAMES.has(segment) ? segment : null;
}

/** 线上访问切到某个应用时记一笔。本机不记。同一个应用这一页里只发一次。 */
export function noteViewedApp(segment: string): void {
  const app = appName(segment);
  if (!app || isLocalDevHost() || notedApps.has(app)) return;
  notedApps.add(app);
  void recordSiteVisit()
    .then(() => recordAppView(app))
    .then((recorded) => {
      if (!recorded) notedApps.delete(app);
    })
    .catch(() => {
      notedApps.delete(app);
    });
}

async function loadTotal() {
  publish(await getVisitTotal());
}

/**
 * 每个标签页会话记一次访问。localhost 只拉总数，避免开发时把线上次数打高。
 * 重复调用（含 React Strict Mode）共用同一次请求。
 */
export function recordSiteVisit(): Promise<void> {
  task ??= run();
  return task;
}

async function run() {
  if (isLocalDevHost()) {
    try {
      await loadTotal();
    } catch {
      /* 保持 987 */
    }
    return;
  }

  let already = false;
  try {
    already = sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    already = false;
  }
  if (already) {
    try {
      await loadTotal();
    } catch {
      /* 保持 987 */
    }
    return;
  }

  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    /* 隐私模式写不了时仍记这一次 */
  }

  try {
    publish(await recordVisit());
  } catch {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  }
}
