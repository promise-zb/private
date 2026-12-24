# 1. Docker 版本时间线

「Docker」常被混成三样东西：**Docker Engine**（守护进程 + CLI）、**Docker Desktop**（Mac/Windows 套件）、**Compose**（多容器编排文件）。下面 Engine 为主。

镜像和容器的模型从 **1.0** 就定了。这张表用来查「这个语法从哪一版才有」，不必背整张表。对象怎么用见 [概念](./02-concepts.md)，菜谱见 [Dockerfile 与 Compose](./03-dockerfile-and-compose.md)。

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

## 入门

版本号解决的是：文档和报错对得上哪一代 Engine。

### 看 Server，不看关于页

客户端和守护进程可以不是同一个补丁号，写菜谱时以 Server 为准。

```bash
docker version --format '{{.Server.Version}}'
```

得到 `29.x` 就是本稿主线；得到 `28` 或 `20.10` 也还能打镜像。Desktop 关于页上的 4.x 是套件版本。

### 1.0 已经定了模型

**1.0（2014-06）** 之后，镜像是只读层、容器是跑起来的进程，这个关系没有换过。

```bash
docker run --rm hello-world
```

这条能跑通，说明本机的 Engine 已经能拉镜像、起容器。后面的版本号主要是构建更好用。

### OCI 让镜像可以换运行时

**2015** 的 OCI 规定了镜像怎么打包、`runc` 怎么把进程拉起来。

```bash
docker image inspect nginx:alpine --format '{{.RootFS.Type}}'
```

类型一般是 `layers`。同一份层可以在 Docker Engine 里跑，也可以在 k8s/k3s 的 containerd 里跑。

### 版本号曾经按年月编号

**17.03** 起改成 YY.MM，所以 17、18、19、20 都是大版本，不是 1.17 那种补丁。

```text
17.05  多阶段
18.09  BuildKit 可开
20.10  常见的旧机器
23.0   回到主版本号，BuildKit 默认开
```

看到教程写「Docker 17」时，它多半在说 2017 年的 Engine，不是 1.17。

### 29 是本稿的主线

**29.0（2025-11）** 起是当前主线，静态包里的 containerd 到了 **2.x**。**29.7** 是 2026-08 这篇对照的补丁线。

```bash
docker info --format '{{.ServerVersion}} {{.Driver}}'
```

第二项是存储驱动，常见 overlayfs。它和「集群节点用不用 Docker」是两件事：节点可以只用 containerd。

## 初级

写 Dockerfile 时，用版本表判断三条语法能不能用。

### 多阶段从 17.05 开始

`FROM … AS` 再 `COPY --from` 把编译留在前面的阶段，最终镜像只保留最后一次 `FROM`。

```dockerfile
FROM node:20-bookworm-slim AS builder
FROM nginx:alpine
COPY --from=builder /repo/dist/main /usr/share/nginx/html
```

**≥17.05** 就能用。本仓库的根文件就是这个形状，builder 里还有 pnpm 和 Turbo。

### ARG 从 1.9 开始

构建参数只在 `docker build` 时传入，运行中的容器不会自动多一个同名环境变量。

```dockerfile
ARG APP=main
```

`APP` 默认 `main`。要在 `docker run` 之后还能读到，得再写 `ENV`。本仓库在 `ARG` 后面写了 `ENV APP=$APP`。

### 探活指令从 1.12 开始

`HEALTHCHECK` 让 Engine 按间隔去打容器，`docker ps` 的状态会变成 healthy 或 unhealthy。

```dockerfile
HEALTHCHECK --interval=30s CMD wget -q -O- http://127.0.0.1/ || exit 1
```

**≥1.12** 才有这条指令。集群里的存活探针是另一套字段，写在 Pod 上。

### 缓存挂载要 BuildKit

`RUN --mount` 是 BuildKit 的语法。可选打开是 **≥18.09**，默认打开是 **≥23.0**。

```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=cache,target=/root/.local/share/pnpm pnpm install --frozen-lockfile
```

Engine 23 以上这条能过。旧 builder 会把 `--mount` 报成语法错。

### 第一行可以声明语法版本

`# syntax=docker/dockerfile:1` 让构建使用 Dockerfile 前端的新语法，它跟着 BuildKit 走。

```dockerfile
# syntax=docker/dockerfile:1
FROM nginx:alpine
```

这行是给构建器看的，不会出现在最终镜像的文件里。没有 BuildKit 时，先拿掉这行和 `RUN --mount`。

### Compose 的命令中间是空格

V2 起，插件命令是 `docker compose`。带连字符的 `docker-compose` 是 Python 写的 V1，**2023-07** 停更。

```bash
docker compose version
```

有输出就是 V2 插件，2026 年 CLI 可到 **v5.x**。本仓库的 Compose 文件在 `configs/docker/docker-compose.yml`，这条用来确认该敲哪一个命令。

## 中级

要交一份能跑的前端镜像，认准 **17.05** 之后的多阶段，再加 **23.0** 之后默认的 BuildKit。

### 23 以上可以直接写本仓库这种两阶段

旧机器停在 **20.10** 或 **28** 时，多阶段仍然能用；`RUN --mount` 要先确认 BuildKit 开着。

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

这是教学缩略。仓库里的拷贝顺序和 `envsubst` 以 `configs/docker/Dockerfile` 为准。开发不靠这张表，本机 Vite 照旧。

### 旧 Engine 上先关掉新语法

发行版锁在 18.09 且没开 BuildKit 时，多阶段可以留，缓存挂载先拿掉。

```bash
DOCKER_BUILDKIT=1 docker build -t private-main:dev .
```

**≥18.09** 可以用这个环境变量打开 BuildKit。**≥23.0** 已经默认开，不必再设。

### Compose 文件的版本头已经弱化

`version: "3.8"` 是旧文件顶部的声明。新的 compose-spec 可以不写这行，CLI 的大版本和文件头不是一一对应。

```yaml
services:
  web:
    image: private-main:dev
    ports:
      - "8080:80"
```

读文件时先找 `services`。V1 的 `docker-compose` 在 **2023-07** 之后不再维护，新环境用 `docker compose up`。

### Mac 上的 Engine 在 Linux 虚拟机里

没有 Linux 内核的系统，靠 Desktop、Colima、OrbStack 或 Rancher Desktop 提供一台小 Linux。

```bash
docker info --format '{{.OperatingSystem}} {{.Architecture}}'
```

命令和 Linux 上相同。绑定挂载的路径、端口从哪张网卡出去，手感和真 Linux 不完全一样。Apple 芯片上架构常常是 arm64。

### 20.10 仍然能打多阶段

**20.10（2020-12）** 是很多旧 CI 还停着的版本，多阶段和 `ARG` 都已经有了。

```bash
docker version --format '{{.Server.Version}}' | cut -d. -f1
```

主版本是 20 时，照常用两阶段。见到 `RUN --mount` 再决定要不要打开 BuildKit，或把那一行改成普通 `RUN`。

## 高级

镜像要进仓库、或要在权限更紧的环境里构建时，版本号还决定这三件事。

### 多架构用 buildx 一次打出

buildx 随 BuildKit 提供。一条命令可以打出 amd64 和 arm64。

```bash
docker buildx build --platform linux/amd64,linux/arm64 -t registry.example.com/private-main:abc1234 --push .
```

Mac（Apple 芯片）本地 `docker build` 默认是 arm64，云主机常常是 amd64。平台不一致时，镜像会在服务器上起不来。

### rootless 从 19.03 的实验长成可用

**19.03** 开始试验让守护进程不必以 root 跑，2026 年这条路已经能用。

```bash
dockerd-rootless-setuptool.sh install
```

本仓库打的是 nginx 静态镜像，普通 Engine 就能完成构建。只有公司要求构建机上没有 root 守护进程时，再走 rootless。装好之后 `docker build` 的写法不变。

### 29 的静态包带 containerd 2.x

**29.0（2025-11）** 的静态包把自带的 containerd 升到了 **2.x**。这是 Engine 内部的运行时版本。

```bash
docker info --format '{{.ContainerdCommit.ID}}'
```

集群节点用不用 Docker Engine，和这个提交号无关。k3s 自己也带 containerd，版本随 k3s 的 tag 走，见 [k3s 时间线](../k3s/01-version-timeline.md)。

### 密钥挂载不会留在层里

BuildKit 可以让某一次 `RUN` 临时看到密钥，这一层的历史里不保存文件内容。

```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc pnpm install --frozen-lockfile
```

构建时加 `--secret id=npmrc,src=$HOME/.npmrc`。本仓库按 lockfile 安装公开依赖，一般用不上；私有 npm 源才需要。节点上的 Kubernetes 版本见 [Kubernetes 时间线](../kubernetes/01-version-timeline.md)。Docker 29 和 k8s 1.36 没有绑定关系。

## 看完你应该能

- 用 `docker version` 读出 Engine，并和 Desktop 4.x 分开
- 指出多阶段从 **17.05**、BuildKit 默认从 **23.0**、当前主线是 **29.0（2025-11）**
- 认出 `docker compose` 是 V2，`docker-compose` 已在 **2023-07** 停更
- 在旧 Engine 上报 `RUN --mount` 语法错时，知道先看是不是 BuildKit
- 用 buildx 说明 amd64 和 arm64 为什么要写进同一个标签
- 知道 OCI 镜像可以交给 k8s/k3s，不必在节点上装同一版 Engine
