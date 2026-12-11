# 3. Dockerfile 与 Compose

Dockerfile 是生产镜像的菜谱。Compose 是本机把多个容器一起拉起来的文件。本仓库有根 `Dockerfile` 和整站用的 `Dockerfile.cvm`，**没有** `docker-compose.yml`。开发继续本机 Node + Vite。

## 入门

一条镜像菜谱从基础镜像开始，以默认启动命令结束。最小的一页静态站：

```dockerfile
FROM nginx:alpine
COPY dist/main /usr/share/nginx/html
```

`docker build -t private-main:dev .` 之后，镜像里只有 nginx 和拷进去的文件。浏览器能打开的是容器跑起来的结果，不是 Dockerfile 本身。

本仓库真正的菜谱比这长：构建阶段还要 Node 和 pnpm。上面三行只说明「运行时是 nginx」。

## 初级

按执行顺序记这几条就够写前端镜像。每天改菜谱，动的是其中两三段。

| 指令 | 作用 |
| --- | --- |
| `FROM` | 基础镜像；多阶段可写多次 |
| `WORKDIR` | 后续命令的当前目录 |
| `ARG` | 构建参数，**不会**自动进运行时环境 |
| `ENV` | 镜像内环境变量，运行时还在 |
| `COPY` / `ADD` | `COPY` 更可预期；`ADD` 会解包远程 URL（少用） |
| `RUN` | 构建时执行（安装依赖、编译） |
| `EXPOSE` | 文档性端口，**不会**真的发布端口 |
| `CMD` | 容器默认命令（可被 `docker run` 覆盖） |
| `ENTRYPOINT` | 固定入口；常和 `CMD` 搭配当默认参数 |
| `HEALTHCHECK` | **≥1.12** 探活 |
| `USER` | 之后进程的用户 |

构建参数和运行时端口分开写：

```dockerfile
ARG APP=main
ENV PORT=80
```

`APP` 只在 `docker build --build-arg APP=main` 时存在。`PORT` 会留在容器里，本仓库用它渲染 nginx 的 `listen`。

默认命令用 exec 数组，信号才能直接到进程：

```dockerfile
CMD ["nginx", "-g", "daemon off;"]
```

写成 shell 字符串时，PID 1 是 shell，停容器会慢半拍。

声明端口不会自动映射到主机：

```dockerfile
EXPOSE 80
```

真正打开主机端口的是 `docker run -p 8080:80`。`EXPOSE` 只是文档。

最常见的一个错：把 `ARG APP` 当成运行时环境变量，进容器 `echo $APP` 是空的。要在运行时读到，得再写 `ENV`。第二个紧挨着的错是以为 `EXPOSE` 已经发布了端口。

## 中级

要交付能跑的服务，用多阶段（**≥17.05**）：编译器留在第一阶段，第二阶段只拷 `dist`。

```dockerfile
FROM node:20-bookworm-slim AS builder
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@10.13.1 --activate
RUN pnpm install --frozen-lockfile
RUN pnpm exec turbo run build --filter=${APP}
FROM nginx:alpine
COPY --from=builder /repo/dist/${APP} /usr/share/nginx/html
```

`--from=` 可以是前面的 `AS` 名，也可以是别的镜像。`APP` 默认 `main`。什么时候用：生产镜像要小、里面没有 `pnpm` 和源码。什么时候别用：本机调试。多阶段不会提供 Vite 热更新。锁文件怎么拷、`nginx.conf.template` 怎么写，以仓库里的 `Dockerfile` 为准。模板用 `envsubst` 把 `${PORT}` 写进 `listen`。SPA 刷新靠 `try_files … /index.html`，这样前端路由在刷新时仍回到 `index.html`。

构建时若跳过 lockfile、直接 `COPY . .` 再安装，任何源码改动都会让 `pnpm install` 重跑。先拷 `package.json` 和 lockfile，是这条菜谱里最值钱的顺序。`pnpm install --frozen-lockfile` 要求锁文件和声明一致，CI 才不会悄悄装上另一套版本。

本仓库根文件用构建参数选择子应用：

```dockerfile
ARG APP=main
RUN pnpm exec turbo run build --filter=${APP}
```

不传 `--build-arg` 时就是 `main`，产物在 `dist/main`。整站不要用这个过滤，改 `Dockerfile.cvm` 的 `pnpm run build` 加 `postbuild`。

BuildKit（可选 **≥18.09**，默认 **≥23**）才有缓存挂载和密钥挂载：

```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=cache,target=/root/.local/share/pnpm \
    pnpm install --frozen-lockfile
```

旧 builder 见到 `RUN --mount` 会报语法错。先看 `docker buildx version`，Desktop 默认已经是 BuildKit。`docker buildx build` 还可以做多架构（`linux/amd64,linux/arm64`），并把镜像直接推到仓库。

本机若真要同时起页面和别的进程，Compose 用一份 YAML 代替一长串 `docker run`。命令中间是空格：`docker compose up -d`（V2+）。带连字符的 `docker-compose` 是 V1，**2023-07** 停更。

```yaml
services:
  web:
    build: .
    ports:
      - "8080:80"
    environment:
      PORT: "80"
  api:
    image: ghcr.io/example/api:1.2.3
    depends_on:
      - web
```

同一项目里，服务名可以当主机名，例如 `http://api:3000`。`ports` 才映射到你的电脑；服务之间用容器端口互访。`version: "3.8"` 在新 spec 里已经弱化，新文件可以不写。什么时候用 Compose：你的电脑上要同时起好几个依赖。什么时候别用：本仓库现在没有这份文件；生产集群（k8s/k3s）一般也不跑 Compose，同一份镜像改用 Deployment 和 Service 描述。

## 高级

镜像要交给别人拉，再补仓库和探活。只在本机 `docker run` 的话，现在用不上也没关系。

推到仓库（默认 Docker Hub；公司常用 GHCR、Harbor、云厂商 ACR/ECR）：

```bash
docker tag private-main:dev registry.example.com/private/main:abc1234
docker push registry.example.com/private/main:abc1234
```

tag 约定是 `registry/org/name:git-sha`。`:latest` 在集群里会被缓存，看起来像更新了，节点仍用旧层。k8s 拉私有镜像要 `imagePullSecrets`，那是集群侧的事。

容器自己报健康（**≥1.12**）：

```dockerfile
HEALTHCHECK CMD wget -q -O- http://127.0.0.1:80/ || exit 1
```

`docker ps` 的 STATUS 会出现 `healthy`。集群里更常用探针，不必在前端镜像里先写这条。密钥仍然用 BuildKit 的 `RUN --mount=type=secret`，不要写进 `ENV`。

## 看完你应该能

- 分清 `ARG`、`ENV`、`EXPOSE`、`CMD` 谁在构建时、谁在运行时生效
- 写出 15 行内的两阶段 Dockerfile：Node 构建，nginx 只收 `dist`
- 用 exec 形式写 `CMD`，让停止信号能到 nginx
- 判断本仓库要不要 Compose：现在不要
- 给镜像打 git sha 标签再 `docker push`，避开 `:latest`
