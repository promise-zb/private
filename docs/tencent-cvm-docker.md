# 腾讯云机器：Docker 镜像部署前端

本文把本仓库 **整站静态资源**（`dist/`，含 qiankun 主应用 + 子应用）打成镜像，推到 **腾讯云容器镜像服务（TCR）**，在 **CVM / 轻量应用服务器** 上 `docker run`。  
概念在博客子应用的 Docker 教程（`/blog/guide/docker`）；集群编排见同站的 k3s、Kubernetes 教程。

当前线上前端有两处，用的是同一份 `dist/`：Cloudflare Workers（https://private.promise-zb.workers.dev）和 GitHub Pages（https://promise-zb.github.io，静态文件在 `promise-zb.github.io` 的 `gh-pages`）。本条路径是再把这份产物放到自己的机器上。

## 和现有 `Dockerfile` 的差别

[`configs/docker/Dockerfile`](../configs/docker/Dockerfile) 打 **一个** console 应用，并保留 `/login/`、`/main/` 前缀，给 [按子应用部署](./console-docker.md) 用。

本仓库生产环境的 Vite `base` 是 **`/main/`、`/login/`、`/agent/` …**（与 Pages 一致）。把 `dist/main` 拷到 html **根** 会导致 JS/CSS 仍请求 `/main/assets/…` 而文件不在那。上腾讯云整站必须：

1. 构建 **全部站点微前端**（`apps/console/*`），再跑 **`pnpm run postbuild`**（生成 `dist/index.html`、`404.html`）。
2. 把 **整棵 `dist/`** 拷进 nginx。

整站一个容器用 [`configs/docker/Dockerfile.cvm`](../configs/docker/Dockerfile.cvm)。要按子应用分别更新，用 `configs/docker/Dockerfile` 加网关，见 [console-docker.md](./console-docker.md)。

```
本机 / CI
  pnpm build + postbuild     → dist/main dist/login … dist/index.html
  docker build -f configs/docker/Dockerfile.cvm
        ↓
  推 TCR（个人版 ccr.ccs.tencentyun.com / 企业版 *.tencentcloudcr.com）
        ↓
  CVM：docker pull && docker run -e PORT=80 -p 80:80
        ↓
  安全组 80/443 →（可选）域名 + 宿主机 HTTPS 反代
```

## 1. 机器与网络

| 项 | 建议 |
| --- | --- |
| 产品 | **云服务器 CVM** 或 **轻量应用服务器**；系统 **Ubuntu 22.04/24.04** 或 TencentOS |
| 规格 | 静态站：2 核 2G 足够；构建镜像建议在本机/CI 做，机器只跑 nginx 容器 |
| 地域 | 与 TCR、用户就近；CVM 与 TCR **同地域** 可走内网拉镜像 |
| 安全组 / 防火墙 | 入站 **22**（建议限 IP）、**80**、**443**；出站放行（拉镜像） |
| 公网 | 要绑定域名就买公网 IP；只要内网预览可只用内网 IP |

控制台路径（名称以控制台为准）：**云服务器 → 实例 → 安全组**，或轻量的防火墙。只开 Docker 映射端口，不要把 `2375` 暴露到公网。

## 2. 机器上安装 Docker

SSH 登录后装 **Docker Engine**（命令以当前发行版文档为准）。装好后：

```bash
sudo docker version
sudo usermod -aG docker $USER   # 重新登录后可免 sudo
```

国内拉 `nginx:alpine`、`node:24` 常慢：在 **容器镜像服务控制台** 看「镜像加速器」，把地址写入 `/etc/docker/daemon.json` 的 `registry-mirrors` 后 `sudo systemctl restart docker`。加速器只加快 **Docker Hub 基础镜像**；你自己的应用镜像走 TCR，不靠加速器。

## 3. 镜像仓库（TCR）

不要把镜像只放本机再 `docker save | ssh`（能应急，难更新）。用 **腾讯云容器镜像服务**：

| | 个人版 | 企业版 |
| --- | --- | --- |
| 域名 | `ccr.ccs.tencentyun.com`（香港等独立域以控制台为准，如 `hkccr.`） | `<实例名>.tencentcloudcr.com` |
| 登录用户 | **主账号 AppID / UIN**（控制台登录指引上的 username，不是邮箱） | 访问凭证里的用户名 |
| 密码 | 控制台「初始化密码」 | 临时或长期凭证 |
| 地址形态 | `ccr.ccs.tencentyun.com/<命名空间>/<仓库>:<tag>` | `<实例>.tencentcloudcr.com/<命名空间>/<仓库>:<tag>` |

个人版：开通 → 选地域（大陆个人版常挂在广州，部分地域可内网访问）→ **初始化密码** → 建 **命名空间**（例如 `private`）。仓库可在首次 `push` 时自动创建。

本机登录（示例为个人版）：

```bash
docker login ccr.ccs.tencentyun.com --username=<主账号ID>
```

CVM 上同样 `docker login` 一次，或把凭证放在该机器用户的 `~/.docker/config.json`（权限 600，不要提交到 Git）。

## 4. 本机构建并推送

在仓库根（与 `pnpm-workspace.yaml` 同级），Docker Desktop / Colima / OrbStack 已开：

```bash
# 整站镜像；tag 用 git sha，不要用 latest 当生产唯一标记
SHA="$(git rev-parse --short HEAD)"
NS=ccr.ccs.tencentyun.com/<命名空间>/web

docker build -f configs/docker/Dockerfile.cvm -t "${NS}:${SHA}" -t "${NS}:prod" .
docker push "${NS}:${SHA}"
docker push "${NS}:prod"
```

`configs/docker/Dockerfile.cvm` 内是 `pnpm run build` + `pnpm run postbuild`，产物布局与 Workers 静态资源相同。构建要能访问 npm（corepack 拉 pnpm）。单应用 **`pnpm --filter <app> build`** 不够：不会跑 workspace 的 `^generate`（OpenAPI），也不生成根 `index.html`。

可选：把构建丢到 GitHub Actions，Secret 里放 TCR 密码，`docker/login-action` 后 buildx push。机器只 `pull` + `run`。

## 5. 机器上跑起来

```bash
NS=ccr.ccs.tencentyun.com/<命名空间>/web
SHA=<与推送相同的 tag>

docker pull "${NS}:${SHA}"
docker rm -f web 2>/dev/null || true
docker run -d \
  --name web \
  --restart unless-stopped \
  -e PORT=80 \
  -p 80:80 \
  "${NS}:${SHA}"
```

镜像默认 `PORT=80`。若改容器内端口，再传 `-e PORT=...`，并让 `-p` 右侧和它一致。

浏览器访问 `http://<公网IP>`。根路径是 postbuild 的 `dist/index.html`（主应用）；`/login/`、`/agent/` 等为子应用静态目录。刷新这些目录时回 `/index.html`，由主应用壳再挂子应用，和 Workers 的单页回退一样。

用 Compose 也可以（机器上 `docker compose`，Compose **V2**）：

```yaml
services:
  web:
    image: ccr.ccs.tencentyun.com/<命名空间>/web:prod
    container_name: web
    restart: unless-stopped
    environment:
      PORT: "80"
    ports:
      - "80:80"
```

## 6. 域名与 HTTPS

1. DNSPod / 腾讯云 DNS：A 记录到 CVM 公网 IP。
2. 安全组放行 **443**。
3. TLS **不要打进前端镜像**。在宿主机用 Caddy / nginx 听 443，反代到 `127.0.0.1:80`，证书用腾讯云 SSL（可免费 DV）或 Caddy 自动签。

容器继续只映射本机 80；公网 80 可只给 Caddy 做跳转。证书续期发生在宿主机，更新镜像不必碰密钥。

## 7. 更新与回滚

```bash
docker pull "${NS}:${新SHA}"
docker rm -f web
docker run -d --name web --restart unless-stopped -e PORT=80 -p 80:80 "${NS}:${新SHA}"
```

回滚：改回旧 tag 再 `run`。旧镜像未 `docker image prune` 前都在本地。

## 8. 排障

| 现象 | 先查 |
| --- | --- |
| 浏览器连不上 | 安全组 / 轻量防火墙是否放行 80；`docker ps` 是否在跑；`curl -I http://127.0.0.1` |
| 页面空、资源 404 | 整站容器是否漏了 `postbuild`；按子应用部署时网关是否在跑 |
| 接口跨域失败 | 页面不在 `*.workers.dev`、`github.io` 或本机时，给 api-server 配 `CORS_ALLOWED_ORIGINS` |
| nginx 起不来 | `PORT` 不是数字；`docker logs web` |
| `pull` 拒绝 | 未 `docker login`；用户名不是 AppID；命名空间写错 |
| 拉镜像极慢 | CVM 与 TCR 不同地域走了公网；改同地域或开内网访问 |
| `/login/` 刷新 403 | nginx 不要对目录走 `$uri/`；应回 `/index.html`。不要只用 `dist/login` 当整站根 |

## 9. 什么时候不要停在「一台机 + docker run」

- 要滚动更新、多副本、证书自动进集群：同一镜像改上 **k3s** 或腾讯云 **TKE**。入门见博客里的 k3s 教程（`/blog/guide/k3s`）。
- 只要静态托管、不想管机器：继续用 Cloudflare Workers。
- 不要在 CVM 上装 Node 再 `pnpm build` 当生产（机器变构建机、产物不进镜像，回滚困难）。构建在本机或 CI，机器只跑 nginx 容器。
