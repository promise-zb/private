let logged = false;

interface DeployImportMeta extends ImportMeta {
  readonly env: {
    readonly VITE_DEPLOY_TAG?: string;
    readonly VITE_DEPLOY_BRANCH?: string;
  };
}

/**
 * 在应用入口调用一次；无 `VITE_DEPLOY_TAG` 时静默跳过。
 * 打印格式：`【main】【v1.0.0-202612241004-123asdas-hybrid】【main分支】`
 * @param appName 子应用 / 主应用标识（如 main、login、skill），会显示在日志前缀
 */
export function logDeployTag(appName: string, style = 'color:#0f766e;font-size:14px;font-weight:600'): void {
  if (logged) return;
  const env = (import.meta as DeployImportMeta).env;
  const tag = env.VITE_DEPLOY_TAG;
  if (typeof tag !== 'string' || tag.length === 0) return;
  logged = true;
  const branch = typeof env.VITE_DEPLOY_BRANCH === 'string' ? env.VITE_DEPLOY_BRANCH.trim() : '';
  const branchPart = branch ? `【${branch}分支】` : '';
  console.log(`%c【${appName}】【${tag}】${branchPart}`, `${style};letter-spacing:0.02em`);
}
