/** 编辑器 / tsc 用最小 `Deno` 声明；运行时由 Deno 提供。 */
interface ImportMeta {
  readonly main: boolean;
}

declare namespace Deno {
  namespace env {
    function get(key: string): string | undefined;
  }
  function serve(
    handler: (request: Request) => Response | Promise<Response>,
  ): { shutdown(): Promise<void> };
  function serve(
    options: { port?: number; hostname?: string },
    handler: (request: Request) => Response | Promise<Response>,
  ): { shutdown(): Promise<void> };
  /** 本地定时任务。生产由 Cloudflare Cron Triggers 调用 worker 的 scheduled。 */
  function cron(
    name: string,
    schedule: string,
    handler: () => void | Promise<void>,
  ): void;
}
