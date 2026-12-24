# 前端按子应用打 Docker 镜像

console 里每个应用单独出镜像。改了哪个，就只重建并重启哪个。浏览器仍走同一个站点，网关按 `/login/`、`/skill/` 这类路径转发。

整站打成一个容器时，继续用 [`configs/docker/Dockerfile.cvm`](../configs/docker/Dockerfile.cvm)，见 [tencent-cvm-docker.md](./tencent-cvm-docker.md)。

## 版本和 tag

子应用 `package.json` 的 `version` 从 `1.0.0` 起。镜像 tag 会写进前端包，打开页面后控制台打印 `【main】【镜像tag】【分支名分支】`。镜像 tag：

```text
v1.0.0-202612241004-123asdas-hybrid
```

- `v1.0.0`：该子应用当前 `version`
- `202612241004`：`Asia/Shanghai` 的年月日时分
- `123asdas`：commit id 前 8 位
- `hybrid`：清单里只有 `linux/amd64` 和 `linux/arm64`

```bash
node scripts/deploy/console_image_tag.mjs login
```

## 怎么跑

仓库根目录：

```bash
node scripts/deploy/emit_compose_image_tags.mjs
docker compose -f configs/docker/docker-compose.yml --env-file configs/.env.compose.local up -d --build
```

打开 `http://127.0.0.1:8080`。第一次要把全部应用都拉起来。

只更新 login：

```bash
node scripts/deploy/emit_compose_image_tags.mjs
docker compose -f configs/docker/docker-compose.yml --env-file configs/.env.compose.local up -d --build login
```

网关和其它子应用不用动。改了 `main` 时同样只重建 `main`，站点根的 `index.html` 会一起更新。

单独打一个 hybrid 镜像：

```bash
TAG="$(node scripts/deploy/console_image_tag.mjs login)"
docker buildx build -f configs/docker/Dockerfile --platform linux/amd64,linux/arm64 --build-arg APP=login --build-arg IMAGE_TAG="$TAG" -t "private-console-login:${TAG}" .
```

这个镜像只提供 `/login/` 下的真实文件。单独 `docker run` 它不能当整站用，前面要有网关。

生产机用已推送的镜像。部署目录里只有流水线拷过去的 `docker-compose.prod.yml` 和 `.env`：

```bash
cd "${COMPOSE_DIR:-/opt/private-console}"
docker compose -f docker-compose.prod.yml --env-file .env up -d --no-deps login
```

## GitHub Actions

[`.github/workflows/console-docker.yml`](../.github/workflows/console-docker.yml) 先做 `code_scan`，再按应用触发子流水线。每个应用自己走 prepare、compile、打镜像、部署。改了 login，只打 login 的镜像，只部署 login。

推送到 `main` 时按 diff 决定应用。也可以在 Actions 里手动选范围，并选择只打镜像、只部署，或两者都做。只部署时按单个应用填写该应用自己的 `image_tag`。同一次流水线里，detect 先生成统一的 `IMAGE_TIME`，各子应用共用这个年月日时分。

镜像推到 `ghcr.io/<owner>/<repo>-console-<app>:<tag>`。生产 Compose 使用同一名字：`${CONSOLE_REGISTRY}-console-<app>`。未配置部署 Secret 时，推送 `main` 只打镜像。部署机配好后再部署，需要这些 Secret：

| Secret | 说明 |
| --- | --- |
| `CONSOLE_DEPLOY_HOST` | 部署机地址 |
| `CONSOLE_DEPLOY_USER` | SSH 用户 |
| `CONSOLE_DEPLOY_SSH_KEY` | SSH 私钥 |
| `CONSOLE_DEPLOY_PATH` | 可选，默认 `/opt/private-console` |
| `WECOM_WEBHOOK_URL` | 可选。配置后，每个应用流水线结束会向企业微信群发送一条 markdown：执行时间、镜像版本、当前分支、最新提交，以及 Pipeline、JOB 日志入口。已映射账号会在同一条消息里 `@` |

部署成功的标题形如 `[console] login 应用部署成功!`。只打镜像时标题是镜像构建。失败或未部署时标题用橙红色。

部署机要先装好 Docker，并能访问 GHCR。第一次把全部应用和网关都发上去。

## 刷新为什么还能回到主应用

子应用镜像里没有 `index.html`，入口是 `entry.html`。浏览器打开 `/login/` 时，子应用容器返回 404，网关改回主应用的页面壳，再由 qiankun 去拉 `/login/entry.html`。`/login/assets/*.js` 这类静态资源缺失时仍返回 404，不会换成主应用 HTML。

## 什么时候要重发多个应用

只改了某个子应用自己的页面，发它自己即可。改了 `@packages/openapi`、`@packages/i18n` 这类被多个应用引用的包，依赖它的应用都要重发。
