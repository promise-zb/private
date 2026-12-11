# 1. Docker 版本时间线

「Docker」常被混成三样东西：**Docker Engine**（守护进程 + CLI）、**Docker Desktop**（Mac/Windows 套件）、**Compose**（多容器编排文件）。下面 Engine 为主。

## Engine 大版本

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 0.x | 2013 | dotCloud 开源；LXC → 自研 libcontainer |
| **1.0** | 2014-06 | 生产可用；镜像 + 容器模型定型 |
| 1.9–1.13 | 2015–2017 | 网络/卷插件、`ARG`（**≥1.9**）、`HEALTHCHECK`（**≥1.12**） |
| **17.03** | 2017-03 | 版本号改成 **YY.MM**；CE / EE 分叉 |
| **17.05** | 2017-05 | **多阶段构建** `FROM … AS` |
| **18.09** | 2018-11 | **BuildKit** 可开（`DOCKER_BUILDKIT=1`） |
| 19.03 | 2019 | 最后一代 19.x；rootless 实验 |
| **20.10** | 2020-12 | 很长寿的 LTS 感版本；Compose V2 插件起步 |
| **23.0** | 2023-02 | 回到 **主版本号**；**BuildKit 默认开** |
| 24–27 | 2023–2024 | containerd / BuildKit / Compose 持续跟进 |
| **28** | 2025 | 许多发行版仍停在这一代 |
| **29.0** | **2025-11** | 当前主线；静态包里的 containerd 已到 **2.x** |
| 29.7 | 2026-08 | 本稿对照的补丁线（如 29.7.2） |

OCI（Open Container Initiative，**2015**）把镜像格式和运行时（`runc`）标准化。所以：**Docker 打的镜像，k8s/k3s 也能跑。**

## 不要和这些版本号搞混

| 名字 | 是什么 |
| --- | --- |
| Docker Desktop | Mac/Win 上的 VM + Engine + UI；版本号独立（4.x） |
| Compose **文件** | `compose-spec`，和 CLI 大版本不是一一对应 |
| Compose **CLI** | V1 Python `docker-compose`（**2023 EOL**）；V2+ 是 Go 插件 `docker compose`；2026 年 CLI 已到 **v5.x** |
| BuildKit | 构建后端（moby/buildkit），Engine 打包进去 |
| containerd | 容器运行时；Engine 用它，k8s/k3s **直接**用它 |
| runc | 真正 `clone` 出进程的 OCI 运行时 |

## 关键行为变化（排障用）

| 变化 | 版本 |
| --- | --- |
| 多阶段构建 | **≥17.05** |
| BuildKit 可选 | **≥18.09** |
| BuildKit 默认 | **≥23.0** |
| `RUN --mount=type=cache` / `secret` / `ssh` | BuildKit |
| `docker compose` 取代 `docker-compose` | Compose **V2**（约 2020–2022 GA） |
| Compose V1 停止维护 | **2023-07** |
| 构建前端语法 `syntax=docker/dockerfile:1` | BuildKit |

Mac 上：没有 Linux 内核，Engine 跑在 **Linux VM** 里（Desktop / Colima / OrbStack / Rancher Desktop）。命令看起来一样，路径、端口、性能和真 Linux 不完全一样。

表用来查「这个语法从哪一版才有」。下面说怎么用这些版本号，不必背整张表。

## 入门

版本号解决的是：文档和报错对得上哪一代 Engine。镜像和容器这套模型从 **1.0（2014-06）** 就定了，后面主要是构建更好用。

看本机 Engine，而不是 Desktop 关于页上的 4.x：

```bash
docker version --format '{{.Server.Version}}'
```

得到 `29.x` 就是本稿主线；得到 `28` 或 `20.10` 也还能打镜像。OCI（**2015**）之后，这份镜像 k8s/k3s 都能跑。

## 初级

写 Dockerfile 时，用版本表判断三条语法能不能用。

多阶段（**≥17.05**）把编译和运行拆开：

```dockerfile
FROM node:20-bookworm-slim AS builder
FROM nginx:alpine
COPY --from=builder /repo/dist/main /usr/share/nginx/html
```

最终镜像只留下第二阶段的文件。

构建参数（**≥1.9**）只在 `docker build` 时传入：

```dockerfile
ARG APP=main
```

`APP` 默认 `main`，运行中的容器里不会自动多一个同名环境变量。

缓存挂载要 BuildKit（可选 **≥18.09**，默认 **≥23.0**）：

```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=cache,target=/root/.local/share/pnpm pnpm install --frozen-lockfile
```

Engine 23 以上这条能过。再确认 CLI 是不是还在叫旧 Compose：

```bash
docker compose version
```

有输出就是 V2 插件（2026 年 CLI 可到 **v5.x**）。带连字符的 `docker-compose` 是 V1，**2023-07** 停更。

最常见的一个错：Mac 上看 Desktop 4.x，以为 Engine 还在 4。构建失败时先看 `docker version` 的 Server。

## 中级

要交一份能跑的前端镜像，认准 **17.05** 之后的多阶段，再加 **23.0** 之后默认的 BuildKit。旧机器停在 **20.10** 或 **28** 时，多阶段仍然能用；`RUN --mount` 要先打开 BuildKit。

```dockerfile
# syntax=docker/dockerfile:1
FROM node:20-bookworm-slim AS builder
ARG APP=main
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@10.13.1 --activate
RUN pnpm install --frozen-lockfile
RUN pnpm exec turbo run build --filter=${APP}
FROM nginx:alpine
COPY --from=builder /repo/dist/${APP} /usr/share/nginx/html
```

什么时候用：CI 或本机要打生产镜像，Engine 在 23 以上可以直接用。什么时候别用：发行版锁在 18.09 且没开 BuildKit 时，先拿掉 `# syntax` 和 `--mount`，只留多阶段。本仓库开发不靠这张表，本机 Vite 照旧。

## 高级

以后镜像要进仓库、或要在根less 环境里构建，再看这两件。现在用不上也没关系。

多架构推送（buildx，随 BuildKit）：

```bash
docker buildx build --platform linux/amd64,linux/arm64 -t registry.example.com/private-main:abc1234 --push .
```

一条命令打出 amd64 和 arm64。Mac（Apple 芯片）打出来默认是 arm64，云主机常常是 amd64，平台不一致时页面镜像会起不来。

**19.03** 的 rootless 在 2026 年已经能用，它让守护进程不必以 root 跑。本仓库打 nginx 静态镜像，先用普通 Engine 即可。containerd 2.x 是 **29.0（2025-11）** 静态包里的运行时，集群节点用不用 Docker Engine，和这个版本号无关。

## 看完你应该能

- 用 `docker version` 读出 Engine，并和 Desktop 4.x 分开
- 指出多阶段从 **17.05**、BuildKit 默认从 **23.0**、当前主线是 **29.0（2025-11）**
- 认出 `docker compose` 是 V2，`docker-compose` 已在 **2023-07** 停更
- 在旧 Engine 上报 `RUN --mount` 语法错时，知道先看是不是 BuildKit
- 知道 OCI 镜像可以交给 k8s/k3s，不必在节点上装同一版 Engine
