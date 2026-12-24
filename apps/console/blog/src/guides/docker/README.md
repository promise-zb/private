# Docker

**定位：** 把应用打成 **镜像**、在本机/CI 里 **跑容器**。本仓库有 `configs/docker/Dockerfile`：多阶段构建前端静态资源，再用 nginx 提供 SPA。集群里真正拉起容器的通常是 **containerd**（k8s / k3s），不一定再经过 Docker Engine。

官方：[docs.docker.com](https://docs.docker.com/) · Engine 发行说明 [28](https://docs.docker.com/engine/release-notes/28/) / [29](https://docs.docker.com/engine/release-notes/29/)

当前主线（2026-08）：**Docker Engine 29.x**（29.0 起于 **2025-11**）。很多 Linux 发行版包、旧文档仍写 24–28，概念通用。

开发仍是本机 Node + Vite。Docker 在这个仓库里只做生产镜像。

## 怎么读

| 顺序 | 文档 | 版本基线 |
| --- | --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) | 1.0 → **29** |
| 2 | [镜像、容器、网络、存储](./02-concepts.md) | 全程；BuildKit **≥18.09**、默认 **≥23** |
| 3 | [Dockerfile 与 Compose](./03-dockerfile-and-compose.md) | 多阶段 **≥17.05**；`docker compose` **V2** |
| 4 | [和本仓库](./04-this-repo.md) | `configs/docker/Dockerfile` + nginx；腾讯云整站用 `configs/docker/Dockerfile.cvm` |

最短路径：镜像 ≠ 容器 → `Dockerfile` 多阶段 → 知道本仓库用 Compose 按子应用拉起 → 知道 **k8s 不需要 Docker Engine**（**1.24** 去掉 dockershim）。

上腾讯云 CVM：**整站**用 [`configs/docker/Dockerfile.cvm`](../../configs/docker/Dockerfile.cvm)，步骤见 [docs/tencent-cvm-docker.md](../../docs/tencent-cvm-docker.md)。按子应用分别更新见 [docs/console-docker.md](../../docs/console-docker.md)。

## 和 k8s / k3s

| 步骤 | 谁来做 |
| --- | --- |
| `Dockerfile` / `docker build` | 打出 OCI 镜像 |
| Docker Engine | 本机与 CI 构建（本仓库这条） |
| containerd / CRI-O | k8s、k3s 节点上跑 Pod（**≥1.24** 默认不再走 Docker） |

继续：[Kubernetes](../kubernetes/) · [k3s](../k3s/)

Kubernetes 负责「跑几份、挂了重启」，k3s 是轻量的那一版 Kubernetes。入口、副本那些写法留在那两篇。

## 入门

这一层把 Docker 放回这条链：它把前端构建结果封成镜像。

### 镜像是打好的包

镜像是只读的文件层，加上默认命令和环境变量，用标签来引用。

```bash
docker image ls
```

`nginx:alpine` 和 `node:24-bookworm-slim` 都是这种标签。本仓库构建阶段用后者，跑起来的阶段用前者。

### 容器是包跑起来的进程

容器在只读镜像上加一层可写层，然后启动里面的进程；停掉容器，这层可写改动跟着消失。

```bash
docker run --rm -p 8080:80 nginx:alpine
```

浏览器打开 `http://localhost:8080` 能看到欢迎页。`--rm` 让容器一停就删掉，镜像还在。

### 先看 Engine 版本

文档和报错要对上 Engine，而不是套件外壳的版本号。

```bash
docker version
```

输出里的 Engine 落在 29.x，就和本稿主线一致；落在 24–28 也照样能读后面的概念。

### Desktop 的 4.x 是另一套编号

Mac 或 Windows 上的 Docker Desktop 是虚拟机加界面，版本号停在 4.x，和 Engine 的 29 不是同一个数。

```bash
docker version --format 'engine={{.Server.Version}}'
```

排错时看这一行的 Server。关于页上的 Desktop 4.x 不能用来判断多阶段或 BuildKit 能不能用。

### 开发机继续跑 Vite

改组件、看热更新，还是本机的 Node 和 Vite；镜像里没有开发服务器。

```bash
pnpm exec turbo run build --filter=main
```

这条和镜像里的构建是同一条路径。只有要看生产包长什么样时，才需要 `docker build`。

### 打出来的是 OCI 镜像

2015 年的 OCI 把镜像格式定成了公共标准，所以这份镜像可以交给别的运行时。

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=main -t private-main:dev .
```

标签 `private-main:dev` 是你在本机起的名字。集群节点上用 containerd 拉同一份镜像即可，不必再装一套 Docker Engine。

## 初级

这一层是每天会敲的几条：打一个单应用镜像，映射端口，看它有没有活着。

### 在仓库根目录构建

当前目录是构建上下文，Dockerfile 在这个上下文里执行。

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=main -t private-main:dev .
```

`APP` 默认就是 `main`，这条和默认值相同。产物镜像里是 nginx 和 `dist/main`。

### 把容器端口送到本机

`-p` 的左边是你电脑上的端口，右边是容器里进程在听的端口。

```bash
docker run --rm -e PORT=80 -p 8080:80 private-main:dev
```

浏览器开 `http://localhost:8080`。`-e PORT=80` 让镜像里的模板把 nginx 的 `listen` 写成 80，所以右边也是 80。

### 看谁还在跑

`docker ps` 只列还在跑的容器，名字和端口映射都在这一张表里。

```bash
docker ps
```

STATUS 里如果是 `Up`，进程还在。表格是空的，说明容器已经退出，接着去看日志。

### 退出前打了什么

容器的标准输出就是日志，nginx 报错会先出现在这里。

```bash
docker logs <id>
```

`<id>` 用 `docker ps` 或 `docker ps -a` 里的那一列。配置里的端口和 `-e PORT` 对不上时，日志里通常有 listen 失败。

### 镜像清单和容器清单是两份

镜像还在，只说明包没删；页面打不开，要再看容器有没有起来、端口有没有映射。

```bash
docker images
docker ps -a
```

`docker ps -a` 连已经退出的容器一起列出来。退出的容器不占端口，可写层还在，直到 `docker rm`。

### 容器里的 localhost 是它自己

你在浏览器里打开的 `localhost` 是你的电脑；容器里的进程访问 `localhost`，到达的是容器自己的网卡。

```bash
docker run --rm private-main:dev wget -q -O- http://127.0.0.1/
```

这条在容器内部请求 nginx。容器要访问你电脑上的 Vite，Linux 用宿主机 IP，Desktop 常用 `host.docker.internal`。

## 中级

这一层把「编译」和「对外提供页面」拆开，并学会读一份别人写的 Compose。

### configs/docker/Dockerfile 是两阶段

builder 用 `node:24-bookworm-slim` 编页面，runtime 用 `nginx:alpine` 只接收静态文件。

```dockerfile
FROM node:24-bookworm-slim AS builder
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@10.13.1 --activate
RUN pnpm install --frozen-lockfile
RUN pnpm exec turbo run build --filter=${APP}

FROM nginx:alpine
COPY --from=builder /repo/dist/${APP} /usr/share/nginx/html
```

这是结构缩略。锁文件拷贝、`ENV APP` 和 `configs/nginx/nginx.conf.template` 以仓库里的文件为准，细节在[和本仓库](./04-this-repo.md)。

### 最终镜像里没有 Node

第二阶段从 nginx 重新开始，builder 里的 pnpm 和源码不会自动跟过来。

```bash
docker run --rm private-main:dev nginx -v
```

打印的是 nginx 版本。运行时镜像没有 `pnpm`，也没有仓库源码。

### 端口写在启动时

`configs/docker/Dockerfile` 的启动命令用 `envsubst` 把 `${PORT}` 写进 nginx 配置，再前台跑 nginx。

```bash
docker run --rm -e PORT=8081 -p 8081:8081 private-main:dev
```

`-e` 和 `-p` 的容器侧要是同一个数字。本机习惯用 `PORT=80` 配 `-p 8080:80`。

### 刷新靠镜像里的回退

单页应用的路径在服务器上没有对应文件，模板用 `try_files … /index.html` 把请求交回前端路由。

```nginx
try_files $uri $uri/ /index.html;
```

这一步发生在生产镜像里，不是 Vite 开发服务器。完整模板在仓库的 `configs/nginx/nginx.conf.template`。

### 本仓库的 Compose 文件

`configs/docker/docker-compose.yml` 拉起网关和各个 console 子应用。`services` 下面每个名字是一个容器。

```yaml
services:
  web:
    image: private-main:dev
    ports:
      - "8080:80"
    environment:
      PORT: "80"
```

`ports` 等价于 `docker run -p`，`environment` 等价于 `-e`。`volumes` 和 `networks` 的读法在[Dockerfile 与 Compose](./03-dockerfile-and-compose.md)。

### 构建上下文别把依赖再送一遍

`.dockerignore` 的作用和 `.gitignore` 类似，把 `node_modules`、`.git` 挡在发送给守护进程的目录之外。

```text
node_modules
.git
dist
```

依赖是在镜像里 `pnpm install --frozen-lockfile` 装的。本机 `node_modules` 送进去又大又慢，Mac 上编出来的原生模块在 Linux 容器里还对不上。

## 高级

这一层把镜像交出去：整站布局、不可变标签、以及节点上谁来跑。

### 整站用另一份菜谱

qiankun 生产 base 是 `/main/`、`/login/` 等。整站一个容器用 `configs/docker/Dockerfile.cvm`；按子应用更新用 `configs/docker/Dockerfile` 加网关。

```bash
docker build -f configs/docker/Dockerfile.cvm -t private-site:dev .
```

`configs/docker/Dockerfile.cvm` 执行 `pnpm run build` 和 `postbuild`，把整棵 `dist` 拷进 html。单应用继续用 `configs/docker/Dockerfile` 和 `APP`。

### 腾讯云单机按那份文档走

推 TCR、在 CVM 上映射 80 的步骤写在仓库文档里，这篇只保留命令的形状。

```bash
docker run --rm -e PORT=80 -p 80:80 private-site:dev
```

步骤见 [docs/tencent-cvm-docker.md](../../docs/tencent-cvm-docker.md)。按子应用部署见 [docs/console-docker.md](../../docs/console-docker.md)。

### 生产标签用不可变的名字

`:latest` 会被机器缓存，看起来像更新了，跑的仍是旧层。交出去的标签用 `v版本-年月日时分-commit前8位-hybrid`。hybrid 只含 `linux/amd64` 和 `linux/arm64`。

```bash
TAG="$(node scripts/deploy/console_image_tag.mjs login)"
docker buildx build -f configs/docker/Dockerfile --platform linux/amd64,linux/arm64 --build-arg APP=login --build-arg IMAGE_TAG="$TAG" -t "registry.example.com/private/console-login:${TAG}" --push .
```

本机的 `:dev` 可以天天覆盖。推进仓库、交给集群的那一个不要覆盖。

### 集群节点跑的是 containerd

**1.24** 去掉的是 kubelet 里的 dockershim。节点上拉起容器的是 containerd 或 CRI-O。

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=main -t private-main:dev .
```

构建留在装了 Docker Engine 的本机或 CI。节点不必为了跑这个 nginx 镜像再装 Docker。副本和入口见 [Kubernetes](../kubernetes/) 与 [k3s](../k3s/)。

## 看完你应该能

- 说出 Docker 只负责镜像，集群上跑容器的是 containerd
- 用 `docker version` 分清 Engine 29.x 和 Desktop 4.x
- 用 `configs/docker/Dockerfile` 打出某一个子应用镜像
- 指出整站一个容器用 `configs/docker/Dockerfile.cvm`，按子应用更新用 Compose 网关
- 读 `configs/docker/docker-compose.yml` 里的 `services`
- 按上面的表决定下一篇读概念、Dockerfile 还是本仓库
