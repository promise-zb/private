# 3. Dockerfile 与 Compose

Dockerfile 是生产镜像的菜谱。Compose 是本机把多个容器一起拉起来的文件。本仓库有 `configs/docker/Dockerfile`、整站用的 `configs/docker/Dockerfile.cvm`，以及 `configs/docker/docker-compose.yml`。开发继续本机 Node + Vite。

菜谱里的每一条指令做一件事。下面按「构建时」和「运行时」分开记，再学会读一份 Compose 的 `services`、`volumes`、`networks`。

## 入门

一条镜像菜谱从基础镜像开始，以默认启动命令结束。

### 最小的静态站只有两行

`FROM` 选定基础镜像，`COPY` 把已经构建好的文件放进 nginx 的网站目录。

```dockerfile
FROM nginx:alpine
COPY dist/main /usr/share/nginx/html
```

`docker build -t private-main:dev .` 之后，镜像里是 nginx 和拷进去的文件。浏览器能打开的是容器跑起来的结果。

### 构建和运行是两次动作

`docker build` 按菜谱做出镜像，`docker run` 才启动进程。

```bash
docker build -t private-main:dev .
docker run --rm -p 8080:80 private-main:dev
```

本仓库真正的菜谱比这两行长：构建阶段还要 Node 和 pnpm。上面只说明「运行时是 nginx」。

### FROM 决定这一阶段的起点

每一次 `FROM` 开始一个新阶段，多阶段文件里可以写多次。

```dockerfile
FROM node:20-bookworm-slim AS builder
```

`AS builder` 给这个阶段起名，后面用 `COPY --from=builder` 来取文件。运行阶段再写一次 `FROM nginx:alpine`。

### WORKDIR 是后面命令的当前目录

相对路径的 `COPY`、`RUN` 都从 `WORKDIR` 算起，它不存在时会被创建。

```dockerfile
WORKDIR /repo
```

本仓库把仓库根放在 `/repo`。写成 `cd /repo` 的 `RUN` 只影响那一行，下一行又回到原来的目录。

### CMD 是容器启动时的默认命令

不在 `docker run` 后面另写命令时，就执行 `CMD`。

```dockerfile
CMD ["nginx", "-g", "daemon off;"]
```

方括号这种 exec 形式让 nginx 成为 PID 1，停止信号能直接送到进程。本仓库为了先跑 `envsubst`，实际写成了调用 `sh` 的数组，见后面的中级。

### 菜谱本身不是正在跑的页面

改 Dockerfile 之后要重新 build，已经在跑的容器还是旧镜像。

```bash
docker build -t private-main:dev .
docker run --rm -e PORT=80 -p 8080:80 private-main:dev
```

开发时的热更新仍在本机 Vite 里完成。

## 初级

按执行顺序记这些指令，就能读懂一份前端镜像菜谱。

### COPY 按上下文原样拷贝

`COPY` 把构建上下文里的文件拷进镜像，不下载 URL，也不自动解压。

```dockerfile
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY turbo.json ./
```

本仓库先拷这些元信息，再拷 `apps`、`packages`、`api`、`scripts`、`backend`、`utils`。路径相对于上下文根，也就是你执行 `docker build` 时的那个目录。

### ADD 多了解压和远程 URL

`ADD` 遇到压缩包会解开，遇到 URL 会去下载，结果比 `COPY` 难预测。

```dockerfile
ADD dist.tar.gz /usr/share/nginx/html
```

前端菜谱用 `COPY`。只有你确实要把一个 tar 包在构建时解开，才用 `ADD`。

### RUN 在构建时执行

`RUN` 的结果写进新的一层，安装依赖和编译都放在这里。

```dockerfile
RUN corepack enable && corepack prepare pnpm@10.13.1 --activate
RUN pnpm install --frozen-lockfile
```

`pnpm@10.13.1` 对齐仓库的 `packageManager`。`--frozen-lockfile` 要求锁文件和声明一致，避免构建机悄悄装上另一套版本。

### ENV 会留到运行时

`ENV` 写进镜像配置，容器每次启动都带上，也能在构建阶段后面的 `RUN` 里读到。

```dockerfile
ENV APP=main
```

本仓库是 `ARG APP=main` 再 `ENV APP=$APP`，所以运行中的容器里有 `APP`。只写 `ARG` 时，`docker run` 之后没有这个变量。

### ARG 只在构建时存在

`ARG` 用 `--build-arg` 传入，改的是这一次 build，不会自动成为容器环境变量。

```dockerfile
ARG APP=main
RUN pnpm exec turbo run build --filter=${APP}
```

```bash
docker build -f configs/docker/Dockerfile --build-arg APP=main -t private-main:dev .
```

不传 `--build-arg` 时就是默认的 `main`。`ARG` 写在 `FROM` 之前时，只对那一行 `FROM` 可见。

### EXPOSE 是文档里的端口

`EXPOSE` 告诉读菜谱的人进程打算听哪个口，它不会把端口发布到你的电脑上。

```dockerfile
EXPOSE 80
```

真正打开主机端口的是 `docker run -p 8080:80`。本仓库 `configs/docker/Dockerfile` 没有 `EXPOSE`，端口以运行时的 `PORT` 和 `-p` 为准。

### ENTRYPOINT 是固定入口

`ENTRYPOINT` 不会被 `docker run` 后面的参数整段替换，那些参数会附加在它后面。

```dockerfile
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]
```

官方 nginx 镜像用入口脚本做准备，再执行 `CMD`。你要整个换掉入口时，用 `docker run --entrypoint`。

### USER 切换后面的进程身份

`USER` 之后的 `RUN`、`CMD`、`ENTRYPOINT` 以这个用户执行。

```dockerfile
USER nginx
```

放在依赖安装完成之后。前面的 `pnpm install` 若需要写系统目录，仍留在 root 阶段；运行阶段再切到 nginx 用户。

### 一条指令对应一层缓存

把会变的文件放在不会变的 `RUN` 后面，改页面时才不会重装依赖。

```dockerfile
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY apps ./apps
```

这是常见顺序。`configs/docker/Dockerfile` 把应用目录放在 `pnpm install` 之前，那些目录变化时安装会重做，再执行 `pnpm exec turbo run build --filter=${APP}`。

### shell 形式的 CMD 多包一层壳

写成字符串时，实际的 PID 1 是 `/bin/sh -c`，停止容器要等 shell 转发信号。

```dockerfile
CMD nginx -g 'daemon off;'
```

能用 exec 数组就用数组。必须先做替换、再启动 nginx 时，数组里显式写 `sh -c`，和本仓库一样。

### docker run 可以盖掉 CMD

`docker run` 镜像名后面的词会替换 `CMD`，用来临时执行别的命令。

```bash
docker run --rm private-main:dev nginx -v
```

这里不再启动网站，只打印 nginx 版本。带 `ENTRYPOINT` 的镜像，这些词会变成入口的参数。

## 中级

要交付能跑的服务，用多阶段把编译器留在第一阶段，并把启动命令写成「先写配置，再跑 nginx」。

### 多阶段从 17.05 开始

第二阶段只拷贝 `dist`，pnpm 和源码留在名为 builder 的那一阶段。

```dockerfile
FROM node:20-bookworm-slim AS builder
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@10.13.1 --activate
RUN pnpm install --frozen-lockfile
RUN pnpm exec turbo run build --filter=${APP}
FROM nginx:alpine
COPY --from=builder /repo/dist/${APP} /usr/share/nginx/html
```

`--from=` 可以是前面的 `AS` 名，也可以是别的镜像名。`APP` 默认 `main`。生产镜像因此没有 Node。本机调试继续用 Vite，多阶段不提供热更新。

### 本仓库的启动先替换端口

nginx 配置是模板，容器启动时用 `envsubst` 把 `${PORT}` 写进 `listen`，再前台运行。

```dockerfile
COPY configs/nginx/nginx.conf.template /etc/nginx/templates/default.conf.template
CMD ["/bin/sh", "-c", "envsubst '$$PORT' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf && nginx -g 'daemon off;'"]
```

Dockerfile 里写成 `$$PORT`，是为了把 `$PORT` 交给容器里的 shell。构建时 Docker 会把 `$$` 收成 `$`。运行时用 `-e PORT=80`。

### SPA 回退写在模板里

找不到文件时，模板用 `try_files … /index.html` 把路径交给前端路由。

```nginx
try_files $uri $uri/ /index.html;
```

这行在 `configs/nginx/nginx.conf.template`，不在 Vite 配置里。刷新 `/main/xxx` 还能打开，靠的是整站镜像里的这份配置，见 [和本仓库](./04-this-repo.md)。

### 过滤一个子应用用 ARG

Turbo 的 `--filter` 决定编哪一个包，默认是 `main`。

```dockerfile
ARG APP=main
ENV APP=$APP
RUN pnpm exec turbo run build --filter=${APP}
```

整站不要用这个过滤。`configs/docker/Dockerfile.cvm` 跑的是 `pnpm run build` 再加 `postbuild`，然后拷贝整棵 `dist`。

### BuildKit 才有缓存挂载

把 pnpm 的缓存目录挂进某一次 `RUN`，下次构建可以复用下载，又不必把缓存提交成一层。

```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=cache,target=/root/.local/share/pnpm \
    pnpm install --frozen-lockfile
```

可选自 **≥18.09**，Engine **≥23** 默认就是 BuildKit。旧 builder 见到 `RUN --mount` 会报语法错。`configs/docker/Dockerfile` 目前用的是普通 `RUN`。

### dockerignore 和 gitignore 各管一摊

构建上下文不读 `.gitignore`，要排除的路径写在 `.dockerignore`。

```text
node_modules
.git
dist
.turbo
```

文件放在上下文根目录，和 Dockerfile 旁边。排除 `dist` 是因为产物应在镜像里重新构建，而不是把你笔记本上的旧 `dist` 拷进去。

### Compose 的 services 是一组容器

`services` 下面的每个键是一个服务，等价于一条带名字的 `docker run`。

```yaml
services:
  web:
    build: .
    ports:
      - "8080:80"
    environment:
      PORT: "80"
```

命令是 `docker compose up -d`，中间有空格，这是 V2。带连字符的 `docker-compose` 是 V1，**2023-07** 停更。本仓库的 Compose 文件在 `configs/docker/docker-compose.yml`。

### ports 才映射到你的电脑

服务之间互访用的是容器端口，`ports` 把其中一些口送到主机。

```yaml
services:
  web:
    image: private-main:dev
    ports:
      - "8080:80"
  api:
    image: ghcr.io/example/api:1.2.3
```

在这个项目的网络里，`web` 访问 API 用 `http://api:3000` 这种服务名，不走 `localhost:8080`。`localhost` 仍是各自容器自己。

### volumes 在 Compose 里有两种写法

短写法直接把命名卷或主机路径挂进容器，长写法放在文件底部的 `volumes` 键里声明。

```yaml
services:
  web:
    image: nginx:alpine
    volumes:
      - site_html:/usr/share/nginx/html:ro
volumes:
  site_html:
```

`site_html:` 这种只有名字的是命名卷。`./dist/main:/usr/share/nginx/html:ro` 这种带路径的是绑定挂载。静态页若已经拷进镜像，可以不写 `volumes`。

### networks 让一组服务互相看见

文件底部的 `networks` 声明网络，服务用 `networks` 列表加入。

```yaml
services:
  web:
    image: private-main:dev
    networks:
      - edge
networks:
  edge:
```

同一网络里，服务名就是 DNS。不写 `networks` 时，Compose 会给这个项目建一个默认网络，服务都能互相解析。

### depends_on 管的是启动顺序

`depends_on` 让某个服务先启动，它不等待对方的 HTTP 已经能访问。

```yaml
services:
  web:
    image: private-main:dev
    depends_on:
      - api
  api:
    image: ghcr.io/example/api:1.2.3
```

API 若还在做自己的启动，web 里的第一次请求仍可能失败。要等就绪，得在 Compose 里写健康检查，或在应用里重试。

### 新文件可以不写 version

`version: "3.8"` 是旧文件的头。现行 compose-spec 以 `services` 为起点。

```bash
docker compose -f compose.yaml config
```

`config` 把合并后的结果打出来，用来核对端口和环境变量，不会启动容器。本仓库没有这个文件，所以这条命令在仓库根目录会提示找不到配置。

## 高级

镜像要交给别人拉、或要在一台机器上同时描述好几个进程时，把标签、探活和 Compose 的其余字段补完。

### 推到仓库前先换上仓库名

标签要包含仓库地址，`docker push` 才知道往哪送。

```bash
docker tag private-main:dev registry.example.com/private/main:abc1234
docker push registry.example.com/private/main:abc1234
```

公司常用 GHCR、Harbor 或云厂商的仓库。`:latest` 会被缓存，交出去的标签用 git sha。私有仓库在集群里还要拉取凭据，那是 Kubernetes 侧的 `imagePullSecrets`。

### 多架构在 buildx 里一次推完

`--platform` 列出要的 CPU，`--push` 直接写入仓库。

```bash
docker buildx build --platform linux/amd64,linux/arm64 \
  --build-arg APP=main \
  -t registry.example.com/private/main:abc1234 --push .
```

Apple 芯片上的本地构建默认是 arm64。云主机若是 amd64，只推本机默认架构会在服务器上起不来。

### HEALTHCHECK 让 docker ps 显示健康

指令从 **≥1.12** 起可用，间隔、超时和重试写在同一条上。

```dockerfile
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -q -O- http://127.0.0.1/ || exit 1
```

`docker ps` 的 STATUS 会出现 `healthy`。镜像里要有 `wget`。集群里更常用 Pod 的探针，前端镜像可以只在本机 `docker run` 时使用这条。

### Compose 里的健康检查是同一件事

服务下的 `healthcheck` 交给 Engine 执行，`depends_on` 可以等到状态变成 healthy。

```yaml
services:
  web:
    image: private-main:dev
    environment:
      PORT: "80"
    healthcheck:
      test: ["CMD", "wget", "-q", "-O-", "http://127.0.0.1/"]
      interval: 30s
      retries: 3
```

`test` 用 exec 数组，和 Dockerfile 的 `CMD` 形式一样。本仓库的 Compose 文件在 `configs/docker/`，这份片段用来读别人的 `compose.yaml`。

### 密钥挂载只在一次 RUN 里可见

BuildKit 的 secret 挂载不会留在最终层，适合私有源的配置文件。

```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \
    pnpm install --frozen-lockfile
```

```bash
docker build --secret id=npmrc,src=$HOME/.npmrc -t private-main:dev .
```

不要把 token 写成 `ENV`。本仓库安装公开依赖时按 lockfile，没有这行。

### Compose 的 env_file 相当于一串 -e

`env_file` 从一个文件读环境变量，`environment` 写在 YAML 里的值更直观。

```yaml
services:
  web:
    image: private-site:dev
    env_file: [runtime.env]
    environment:
      PORT: "80"
```

两边都写了 `PORT` 时，以 `environment` 为准。本仓库没有 Compose 文件，这份片段用来读别人的 `compose.yaml`。

### 整站菜谱换文件名

本仓库的单应用文件是 `configs/docker/Dockerfile`，构建时用 `-f` 指向它。整站用 `-f` 指向 `configs/docker/Dockerfile.cvm`。

```bash
docker build -f configs/docker/Dockerfile.cvm -t private-site:dev .
```

这份文件同样是两阶段：builder 里 `pnpm run build && pnpm run postbuild`，runtime 把整棵 `/repo/dist` 拷进 html。腾讯云步骤见 [docs/tencent-cvm-docker.md](../../docs/tencent-cvm-docker.md)。

### 读一份陌生 Compose 的顺序

先数 `services` 有几个进程，再看谁有 `ports`，谁有 `volumes`，谁在同一张 `networks` 里。

```bash
docker compose config --services
```

有输出就说明当前目录有 Compose 文件。本仓库的文件在 `configs/docker/docker-compose.yml`，要加 `-f`。生产集群一般也不跑 Compose，同一份镜像改用 Deployment 和 Service，见 [Kubernetes](../kubernetes/)。

## 看完你应该能

- 分清 `ARG`、`ENV`、`EXPOSE`、`CMD`、`ENTRYPOINT`、`USER` 谁在构建时、谁在运行时生效
- 用 `COPY` 而不是 `ADD` 拷前端文件，并用 `RUN` 执行 `pnpm install --frozen-lockfile`
- 写出两阶段 Dockerfile：Node 构建，nginx 只收 `dist`
- 读懂本仓库那条 `envsubst` 启动命令里的 `$$PORT`
- 用 `.dockerignore` 排除 `node_modules` 和 `.git`
- 在 Compose 里指出 `services`、`volumes`、`networks` 各管什么，并知道本仓库没有这份文件
- 给镜像打 git sha 标签再 `docker push`，避开 `:latest`
