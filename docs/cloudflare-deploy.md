# Cloudflare 部署说明

线上主站走 Cloudflare Workers。前端是静态资源 Worker，接口和机器人是两个独立 Worker。GitHub Pages 另发一份静态镜像，见 [github-pages-deploy.md](./github-pages-deploy.md)。

| 服务 | 生产地址 | 配置 |
| --- | --- | --- |
| 前端 | https://private.promise-zb.workers.dev | `configs/wrangler.jsonc`，资源目录 `dist/` |
| api-server | https://api-server.promise-zb.workers.dev | `backend/api-server/wrangler.jsonc` |
| bot-server | https://bot-server.promise-zb.workers.dev | `backend/bot-server/wrangler.jsonc` |

## 前置条件

- 仓库 Actions Secret **`CLOUDFLARE_API_TOKEN`**。
- api-server Worker 的 Secret **`XAI_API_KEY`**（Grok API Key）。到 https://console.x.ai 的 API Keys 页创建，填在该 Worker 的「运行时变量和密钥」，不要填 Cloudflare 账号的 Global API Key。
- bot-server Worker 的 Secret：`WECOM_OFF_WORK_WEBHOOK_URL`、`WECOM_ON_WORK_WEBHOOK_URL`，以及可选的 `BOT_TRIGGER_TOKEN`。
- 本地部署需要已登录的 Wrangler，或同样配置上述 Token。

## 如何触发

推送到 `main` 时，`.github/workflows/cloudflare.yml` 会发前端、接口、机器人。也可以在 Actions 里手动 **Run workflow**，范围选 `all`、`front`、`api` 或 `bot`。

工作流用 **Node 22**、pnpm `10.13.1`。前端构建是 `pnpm run build`；pnpm 会接着跑 `postbuild`，写出根 `dist/index.html` 和 `dist/404.html`。

本机：

```bash
pnpm deploy:cf          # 三个都发
pnpm deploy:cf front    # 只发前端
pnpm deploy:cf api      # 只发接口
pnpm deploy:cf bot      # 只发机器人
```

脚本在 `scripts/deploy/cloudflare.sh`。前端先 `pnpm run build`，再用 api-server 目录里的 Wrangler 按 `configs/wrangler.jsonc` 发布 `dist/`。

## 前端

`configs/wrangler.jsonc` 把 `dist/` 当静态资源，`not_found_handling` 为 SPA 回退。生产路径是 `/main/`、`/login/` 等。Cloudflare 前端每次都是整站构建，没有按子应用拆开发布。

## 接口与机器人

- api-server：Hyperdrive 连 Neon；Agent 限流绑定 `AGENT_RATE_LIMITER`。缺少 `XAI_API_KEY` 时 `/agent/gate` 返回 503。细节见 [api-server README](../backend/api-server/README.md)。
- bot-server：Cron 为 UTC `30 0 * * *`、`30 10 * * *`。细节见 [bot-server README](../backend/bot-server/README.md)。

## 相关文件

| 路径 | 作用 |
| --- | --- |
| `.github/workflows/cloudflare.yml` | 推送 `main` 或手动部署 |
| `scripts/deploy/cloudflare.sh` | 本机 `pnpm deploy:cf` |
| `configs/wrangler.jsonc` | 前端静态资源 Worker |
| `backend/api-server/wrangler.jsonc` | 接口 Worker |
| `backend/bot-server/wrangler.jsonc` | 机器人 Worker |
