# Docker

**定位：** 把应用打成 **镜像**、在本机/CI 里 **跑容器**。本仓库根目录有 `Dockerfile`：多阶段构建前端静态资源，再用 nginx 提供 SPA。集群里真正拉起容器的通常是 **containerd**（k8s / k3s），不一定再经过 Docker Engine。

官方：[docs.docker.com](https://docs.docker.com/) · Engine 发行说明 [28](https://docs.docker.com/engine/release-notes/28/) / [29](https://docs.docker.com/engine/release-notes/29/)

当前主线（2026-08）：**Docker Engine 29.x**（29.0 起于 **2025-11**）。很多 Linux 发行版包、旧文档仍写 24–28，概念通用。

## 怎么读

| 顺序 | 文档 | 版本基线 |
| --- | --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) | 1.0 → **29** |
| 2 | [镜像、容器、网络、存储](./02-concepts.md) | 全程；BuildKit **≥18.09**、默认 **≥23** |
| 3 | [Dockerfile 与 Compose](./03-dockerfile-and-compose.md) | 多阶段 **≥17.05**；`docker compose` **V2** |
| 4 | [和本仓库](./04-this-repo.md) | 根 `Dockerfile` + nginx；腾讯云整站用 `Dockerfile.cvm` |

最短路径：镜像 ≠ 容器 → `Dockerfile` 多阶段 → 知道本仓库没有 Compose 文件 → 知道 **k8s 不需要 Docker Engine**（**1.24** 去掉 dockershim）。

上腾讯云 CVM：**整站**用 [`Dockerfile.cvm`](../../Dockerfile.cvm)，步骤见 [docs/tencent-cvm-docker.md](../../docs/tencent-cvm-docker.md)。根 `Dockerfile` 是单应用/Render 布局，和生产 `/main/`、`/login/` 对不上。

## 和 k8s / k3s

| 步骤 | 谁来做 |
| --- | --- |
| `Dockerfile` / `docker build` | 打出 OCI 镜像 |
| Docker Engine | 本机与 CI 构建（本仓库这条） |
| containerd / CRI-O | k8s、k3s 节点上跑 Pod（**≥1.24** 默认不再走 Docker） |

继续：[Kubernetes](../kubernetes/) · [k3s](../k3s/)

下面按阅读顺序：每一步只要会这一层，后面的先放着。

## 入门

这一步只回答：Docker 在这条链上干什么。它把前端构建结果封成镜像。Kubernetes 负责「跑几份、挂了重启」，k3s 是轻量的那一版 Kubernetes，不要在这篇里展开。

先确认本机 CLI 是哪一代：

```bash
docker version
```

输出里的 Engine 版本落在 29.x，就和本稿主线一致；落在 24–28 也照样能读后面的概念。Desktop 的 4.x 是 Mac/Windows 套件的版本，和 Engine 的 29 不是同一个数。

## 初级

读[概念](./02-concepts.md)时，每天会用的就是构建和看一眼是否跑起来。开发仍是本机 Node + Vite，这两条只在要看生产镜像时才敲。

打一个单应用镜像：

```bash
docker build --build-arg APP=main -t private-main:dev .
```

`APP` 默认就是 `main`，这条和默认值相同。

在本机映射端口看页面：

```bash
docker run --rm -e PORT=80 -p 8080:80 private-main:dev
```

浏览器开 `http://localhost:8080`。容器停掉后这次运行也删掉，镜像还在。

看有没有在跑、退出前打了什么：

```bash
docker ps
docker logs <id>
```

最常见的一个错：把 Desktop 的 4.x 当成 Engine 版本，或把 `localhost` 理解成自己的电脑。容器里的 `localhost` 是容器自己。

## 中级

读 [Dockerfile 与 Compose](./03-dockerfile-and-compose.md) 时，只要会把「编译」和「对外提供页面」拆开。本仓库根 `Dockerfile` 就是两阶段：builder 用 `node:20-bookworm-slim`，runtime 用 `nginx:alpine`。

```dockerfile
FROM node:20-bookworm-slim AS builder
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@10.13.1 --activate
RUN pnpm install --frozen-lockfile
RUN pnpm exec turbo run build --filter=${APP}

FROM nginx:alpine
COPY --from=builder /repo/dist/${APP} /usr/share/nginx/html
```

这是结构缩略，锁文件拷贝和 `nginx.conf.template` 以仓库里的文件为准。最终镜像里没有 Node。什么时候用：要一份可推送的生产镜像。什么时候别用：改组件、看热更新，继续本机 Vite。本仓库没有 `docker-compose.yml`，不必为了单页先学 Compose。

## 高级

读[本仓库](./04-this-repo.md) 时再处理「整站」和「以后要不要进集群」。qiankun 生产 base 是 `/main/`、`/login/` 等，根 `Dockerfile` 只拷 `dist/${APP}`，对不上整站。整站用 [`Dockerfile.cvm`](../../Dockerfile.cvm)。

```bash
docker build -f Dockerfile.cvm -t private-site:dev .
```

步骤（推 TCR、CVM 上 `-e PORT=80 -p 80:80`）见 [docs/tencent-cvm-docker.md](../../docs/tencent-cvm-docker.md)。集群节点不必装 Docker，containerd 即可；入口怎么写见 [Kubernetes](../kubernetes/) 和 [k3s](../k3s/)。现在只在本机打镜像的话，这些用不上也没关系。

## 看完你应该能

- 说出 Docker 只负责镜像，集群上跑容器的是 containerd
- 用 `docker version` 分清 Engine 29.x 和 Desktop 4.x
- 用根 `Dockerfile` 打出 `private-main:dev` 并在 8080 打开
- 指出整站要换 `Dockerfile.cvm`，因为生产路径是 `/main/`、`/login/`
- 按上面的表决定下一篇读概念、Dockerfile 还是本仓库
