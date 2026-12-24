# 4. 和本仓库

本仓库是前端 monorepo，**用 Docker 只做生产镜像**，开发仍是本机 Node + Vite。按子应用一起拉起用 `configs/docker/docker-compose.yml`，没有 k8s 清单。

`configs/docker/Dockerfile` 打**一个**子应用，并保留 `/login/`、`/main/` 前缀。整站一个容器用 [`configs/docker/Dockerfile.cvm`](../../configs/docker/Dockerfile.cvm)：全量构建，拷贝整棵 `dist`。镜像、层和 Compose 的读法在 [概念](./02-concepts.md) 与 [Dockerfile 与 Compose](./03-dockerfile-and-compose.md)。

## 入门

Docker 在这里只回答一件事：页面构建完以后，用什么文件对外提供。

### 先打默认的 main

`APP` 不传也是 `main`。得到的镜像里是 nginx 和 `dist/main`，不是 Vite 开发服务器。

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=main -t private-main:dev .
```

在仓库根目录执行。末尾的 `.` 把整个 monorepo 当作构建上下文。

### 两阶段各用一个基础镜像

builder 从 `node:24-bookworm-slim` 开始，runtime 从 `nginx:alpine` 重新开始。

```dockerfile
FROM node:24-bookworm-slim AS builder
FROM nginx:alpine
```

最终镜像只有第二阶段。Node 只在构建阶段出现。

### 工作目录是 /repo

后面的拷贝和 `pnpm` 都相对这个目录。

```dockerfile
WORKDIR /repo
```

容器里的源码路径是 `/repo/apps` 这一类，和你笔记本上的路径不是同一套。

### 本机开发不进镜像

改组件、看热更新，继续本机的 Node 和 Vite。镜像里没有 `vite dev`。

```bash
pnpm exec turbo run build --filter=main
```

这条和镜像里的构建走同一条 Turbo 路径。OpenAPI 生成挂在依赖任务上，所以镜像里用 Turbo，而不是绕开它只跑子应用的 `build`。

### 运行时把端口送进容器

模板在启动时读 `PORT`，映射的容器侧要和它相同。

```bash
docker run --rm -e PORT=80 -p 8080:80 private-main:dev
```

浏览器打开 `http://localhost:8080`。main 镜像带站点根入口；子应用镜像只提供 `/login/` 这类前缀，整站要走 Compose 网关。

### 整站换一份文件名

qiankun 生产 base 是 `/main/`、`/login/` 等，发布物是整棵 `dist/`。

```bash
docker build -f configs/docker/Dockerfile.cvm -t private-site:dev .
```

按子应用分别更新时，用 `configs/docker/Dockerfile` 加 `docker compose`，见 [docs/console-docker.md](../../docs/console-docker.md)。

## 初级

对着仓库改的时候，按 builder、runtime、启动命令三段看。

### pnpm 版本用 corepack 钉死

builder 里启用 corepack，并激活和 `packageManager` 相同的 pnpm。

```dockerfile
RUN corepack enable && corepack prepare pnpm@10.13.1 --activate
```

这里的 **pnpm@10.13.1** 不要随手改成最新版。锁文件是按这个版本算的。

### 先拷工作区和清单

安装前拷进的是包管理需要的文件，以及各个包的源码树。

```dockerfile
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY turbo.json ./
COPY apps ./apps
COPY packages ./packages
COPY api ./api
COPY scripts ./scripts
COPY backend ./backend
COPY utils ./utils
```

`apps`、`packages`、`api`、`scripts`、`backend`、`utils` 在 `pnpm install` 之前就进了镜像。这些目录一变，安装那一层会重做。`backend` 和 `utils` 也在 workspace 里；poetry 构建还要读 `utils/wechat-account-article/collections`。

### 安装必须按锁文件

`--frozen-lockfile` 在锁和声明不一致时直接失败，构建机不会自己改锁。

```dockerfile
RUN pnpm install --frozen-lockfile
```

依赖装在镜像里，不使用你笔记本上的 `node_modules`。

### APP 既是构建参数也写进了环境

默认值是 `main`。`ENV` 让运行中的容器也能读到这次构建选了哪个应用。

```dockerfile
ARG APP=main
ENV APP=$APP
RUN pnpm exec turbo run build --filter=${APP}
```

换子应用时只改构建参数，例如 `--build-arg APP=login`，产物就在 `dist/login`。

### 静态文件放进 nginx 的网站目录

runtime 阶段再次声明 `APP`，从 builder 拷出对应的 `dist`。

```dockerfile
ARG APP=main
ENV APP=$APP
COPY --from=builder /repo/dist/${APP} /usr/share/nginx/html
```

`COPY --from` 只能在这一行使用前一阶段的文件。没有被拷出来的源码和 `node_modules` 不在最终镜像里。

### 模板在启动时写成真正的配置

`configs/nginx/nginx.conf.template` 放进 nginx 镜像约定的模板目录，启动命令再用 `envsubst` 写出 `listen`。

```dockerfile
COPY configs/nginx/nginx.conf.template /etc/nginx/templates/default.conf.template
CMD ["/bin/sh", "-c", "envsubst '$$PORT' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf && nginx -g 'daemon off;'"]
```

`$$PORT` 在构建时变成 `$PORT`，好把容器里的环境变量交给 `envsubst`。`nginx -g 'daemon off;'` 让主进程留在前台。

### 刷新靠 try_files

模板把不存在的路径退回首页，前端路由才能在刷新后继续。

```nginx
try_files $uri $uri/ /index.html;
```

`listen` 的值是 `${PORT}`。所以 `-e PORT=80` 和 `-p` 的容器侧要一起是 80。

### 换子应用只改 APP 和标签

标签是你起的名字，Turbo 过滤哪一个包由 `APP` 决定。

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=login -t private-login:dev .
docker run --rm -e PORT=80 -p 8080:80 private-login:dev
```

拷贝的是 `dist/login`。这仍然是单应用布局，不是整站的 `/login/` 前缀。

### 确认最终镜像里没有 Node

运行阶段的基础镜像是 nginx，可以只问它的版本。

```bash
docker run --rm private-main:dev nginx -v
```

打印 nginx 版本。同一镜像里没有 `pnpm` 命令，也没有仓库源码。

### 看网站目录里有没有首页

构建成功只说明命令退出码是 0，文件是否在 html 目录要再看一眼。

```bash
docker run --rm private-main:dev ls /usr/share/nginx/html
```

应能看到 `index.html`。列表是空的，说明 `dist/${APP}` 没有产出，先在本机跑同一条 Turbo 构建。

## 中级

浏览器要的是静态文件。这一层把单应用、整站、以及本机验证对齐。

### Turbo 会先做依赖包的生成

注释里写了要走 Turbo，才会先跑依赖包的 `^generate`，例如 OpenAPI 生成 `gen/`。

```dockerfile
RUN pnpm exec turbo run build --filter=${APP}
```

不要改成只进入某一个 app 目录执行 `pnpm build`。本地能编过、镜像里失败，先核对是不是绕开了 Turbo。

### 整站构建多一步 postbuild

`configs/docker/Dockerfile.cvm` 的 builder 在安装之后跑全量构建，再跑 postbuild。

```dockerfile
ENV NODE_ENV=production
RUN pnpm run build && pnpm run postbuild
```

基础镜像同样是 `node:24-bookworm-slim`，pnpm 同样是 **10.13.1**，安装同样是 `pnpm install --frozen-lockfile`。

### 整站拷贝的是整棵 dist

runtime 不再按 `APP` 取子目录，网站根就是 monorepo 的 `dist`。

```dockerfile
COPY --from=builder /repo/dist /usr/share/nginx/html
```

这样 html 下面有 `main/`、`login/` 等目录，和 qiankun 生产 base `/main/`、`/login/` 对得上。启动命令仍是 `envsubst` 写 `${PORT}`，模板仍是同一份 `configs/nginx/nginx.conf.template`。

### 本机用 8080 看整站

映射可以放在高位端口，容器里继续听 80。

```bash
docker build -f configs/docker/Dockerfile.cvm -t private-site:dev .
docker run --rm -e PORT=80 -p 8080:80 private-site:dev
```

浏览器看 `http://localhost:8080/main/` 这一类路径。根路径上没有单应用那种「整个站点就是 main」的布局。

### 什么时候用 configs/docker/Dockerfile

只构建某一个 console 应用时用这份文件。

```bash
TAG="$(node scripts/deploy/console_image_tag.mjs main)"
docker buildx build -f configs/docker/Dockerfile --platform linux/amd64,linux/arm64 --build-arg APP=main --build-arg IMAGE_TAG="$TAG" -t "private-console-main:${TAG}" .
```

`APP` 默认 `main`。平台注入的 `PORT` 由同一条 `envsubst` 写进 `listen`。

### 什么时候改用 configs/docker/Dockerfile.cvm

腾讯云上要整站、浏览器路径是 `/main/` 和 `/login/` 时，用 `configs/docker/Dockerfile.cvm`。

```bash
docker run --rm -e PORT=80 -p 80:80 private-site:dev
```

推 TCR、在 CVM 上这样映射的步骤见 **[docs/tencent-cvm-docker.md](../../docs/tencent-cvm-docker.md)**。

### 按子应用用 Compose

`configs/docker/docker-compose.yml` 拉起网关和各个子应用。改了哪个，就 `docker compose -f configs/docker/docker-compose.yml up -d --build <服务名>`。镜像 tag 用 `v版本-年月日时分-commit前8位-hybrid`，hybrid 只含 `linux/amd64` 和 `linux/arm64`。GitHub Actions 按应用单独打镜像、单独部署，见 [docs/console-docker.md](../../docs/console-docker.md)。

```bash
docker compose -f configs/docker/docker-compose.yml --env-file configs/.env.compose.local up -d --build
```

读 `services`、`volumes`、`networks` 的写法在 [Dockerfile 与 Compose](./03-dockerfile-and-compose.md)。

### 仓库里也没有集群清单

Deployment、Service、Helm chart 都还没进仓库。Docker 这一步结束在镜像。

```bash
docker images private-main
```

有 `private-main:dev` 只说明本机打成了。要跑副本和域名，清单得另写，见 [Kubernetes](../kubernetes/) 与 [k3s](../k3s/)。

### 构建上下文很大时先看拷了什么

`configs/docker/Dockerfile` 拷贝 `apps`、`packages`、`api`、`scripts`、`backend`、`utils`、`configs`，这些目录都会进构建上下文。

```text
node_modules
.git
```

若旁边有 `.dockerignore`，应排除 `node_modules` 和 `.git`。没有这份文件时，上下文会把它们一起发给守护进程，构建会变慢。依赖仍以镜像内的 `pnpm install --frozen-lockfile` 为准。

### 改一行页面会让安装层重跑

因为源码树在 `pnpm install` 之前拷入，改 `apps` 里的组件也会使安装那条 `RUN` 失效。

```dockerfile
COPY apps ./apps
RUN pnpm install --frozen-lockfile
```

这是 `configs/docker/Dockerfile` 的实际顺序。常见的「先安装、后拷源码」能让页面改动只重编，那是另一份写法；看本仓库时以文件里的顺序为准。

## 高级

镜像要离开本机时，把标签、架构和集群上的运行时接上。开发仍不放进这一步。

### 交出去的标签用 git sha

本机的 `:dev` 可以覆盖。推进仓库的标签用不会被下一次构建悄悄换成旧缓存的名字。

```bash
docker tag private-site:dev registry.example.com/private/site:abc1234
docker push registry.example.com/private/site:abc1234
```

单应用把 `private-main` 换成同样的形式。`:latest` 不拿来当生产标签。

### 云主机的 CPU 要写进构建

Apple 芯片上直接 `docker build` 得到的是 arm64。腾讯云 CVM 若是 amd64，要在构建时指定平台。

```bash
docker build --platform linux/amd64 -f configs/docker/Dockerfile.cvm -t private-site:dev .
```

只跑在和本机相同的 CPU 上时，可以不写 `--platform`。两边都要跑时，用 buildx 的多平台参数，见 [版本时间线](./01-version-timeline.md)。

### 集群里的环境变量仍然是 PORT

Pod 的 `env` 和 `docker run -e` 把同一个变量送进容器，启动命令不用改。

```yaml
env:
  - name: PORT
    value: "80"
```

`value` 是字符串。nginx 模板只认这个变量，不认 Kubernetes 自己的端口名字。这份 YAML 是示例，仓库里还没有对应文件。

### 节点上不装 Docker

镜像是 OCI 格式，k3s 和 k8s 的节点用自带的 containerd 就能拉起来。

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=main -t private-main:dev .
```

构建留在装了 Engine 的本机或 CI。不要把 Docker 或 kubectl 装进前端镜像，也不要在镜像里放管理员 kubeconfig。

### 入口不是 Dockerfile 的事

k3s 默认入口是 Traefik。完整集群用 Ingress 或 Gateway。它们把域名转到已经在跑的容器。

```text
镜像提供文件和 listen
Service 提供稳定端口
Ingress / Traefik 提供域名
```

`try_files … /index.html` 仍然在镜像里完成。不必为每个前端路由写一条入口规则。写法见 [kubernetes](../kubernetes/) 与 [k3s](../k3s/)。

### 健康检查不在这份 Dockerfile 里

`configs/docker/Dockerfile` 和 `configs/docker/Dockerfile.cvm` 都没有 `HEALTHCHECK`。本机用日志和 HTTP 看它是否活着。

```bash
docker logs page
docker run --rm private-main:dev wget -q -O- http://127.0.0.1/
```

第二条要在 `PORT` 对应的端口上请求；默认示例是容器里的 80。集群里改用 liveness 和 readiness，字段在 Pod 上，不在 Dockerfile 上。

### 不要把开发服务器打进去

`vite` 的开发命令依赖本机文件监听和未打包的模块，和生产镜像的 nginx 不是一条路径。

```bash
pnpm exec vite
```

这条在本机跑。Dockerfile 的 `RUN` 里只有 `pnpm install` 和 Turbo 的 `build`。看生产包时用已经打好的镜像。

### 对照两份文件的差异

两份菜谱的 runtime 都是 `nginx:alpine`，差异在构建命令和拷贝范围。

```text
configs/docker/Dockerfile      turbo --filter=${APP}    拷贝 dist/${APP}
configs/docker/Dockerfile.cvm  build 并且 postbuild     拷贝整棵 dist
```

pnpm 版本、`frozen-lockfile`、`envsubst` 和 `try_files … /index.html` 两边相同。选错文件时，页面能开，路径会错。

## 看完你应该能

- 用 `docker build -f configs/docker/Dockerfile --build-arg APP=login -t private-login:dev .` 打出单应用镜像
- 用 `docker compose -f configs/docker/docker-compose.yml up -d --build` 拉起网关和全部子应用
- 说清 builder 用 `node:24-bookworm-slim`、`pnpm@10.13.1` 和 Turbo，runtime 只有 nginx
- 读懂启动命令里的 `envsubst`
- 整站一个容器改打 `configs/docker/Dockerfile.cvm`，因为生产 base 是 `/main/`、`/login/`
- 指出本仓库有按子应用部署的 Compose，还没有 k8s 清单
- 把同一份镜像交给 containerd 来跑，构建仍留在 Docker Engine
