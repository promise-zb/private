# 2. 镜像、容器、网络、存储

Docker 解决的是：**同一份构建产物，在任何装了兼容运行时的机器上以隔离进程跑起来。** 对写前端的人，就是把构建得到的静态文件和 nginx 封成一个包，换一台机器也能打开同一个页面。

开发仍是本机 Node + Vite。下面的命令只在你要看「生产包长什么样」时才用。Kubernetes 怎么管很多容器，见 [Kubernetes](../kubernetes/)，这篇停在单机上的镜像和容器。

## 入门

镜像是只读的分层文件，容器是它跑起来之后的那一个进程。

### 镜像带上启动说明

镜像里除了文件，还有默认用户、入口命令和环境变量，标签用来选中哪一份。

```bash
docker image ls
```

`nginx:alpine`、`node:20-bookworm-slim` 都是标签。冒号左边是名字，右边是版本或变体。

### 标签可以被很多容器共用

同一个标签背后的只读层只存一份，第二个容器启动时不用再下载。

```bash
docker run --rm -d --name one nginx:alpine
docker run --rm -d --name two nginx:alpine
```

`-d` 放到后台。两个容器各有各的进程，读的是同一套层。

### 容器是只读层上的可写层

进程改过的文件写在容器自己的可写层里，删容器时这一层默认一起删掉。

```bash
docker run --rm -p 8080:80 nginx:alpine
```

浏览器打开 `http://localhost:8080` 能看到欢迎页。`--rm` 表示这个容器一停就删掉，镜像还留在本机。

### 层是构建和拉取的单位

镜像由多层叠成，每一层记录一次文件变化，没变的层可以跳过下载。

```bash
docker image history nginx:alpine
```

上面的行是后加上的层。本仓库构建阶段的层来自 `node:20-bookworm-slim`，运行阶段的层来自 `nginx:alpine`。

### 删容器不会删镜像

容器清单和镜像清单分开，页面关掉只影响这一次运行。

```bash
docker rm -f one two
docker image ls nginx
```

`nginx:alpine` 还在，下次 `docker run` 不用重新拉。

### 容器共享宿主机的内核

隔离靠的是进程命名空间和资源限制，不是再装一台完整的虚拟机。

```bash
docker run --rm nginx:alpine uname -a
```

打印的内核和宿主机是同一个。Linux 宿主机上跑的是 Linux 容器；Mac 能跑，是因为 Engine 在一台 Linux 虚拟机里。

### 前台进程停了，容器就停了

容器的生命周期跟着主进程，nginx 若被配成后台脱离，容器会马上退出。

```bash
docker run --rm nginx:alpine nginx -g 'daemon off;'
```

`daemon off` 让 nginx 留在前台。本仓库的启动命令最后也是 `nginx -g 'daemon off;'`。

### 端口映射写成主机比容器

`-p` 把你电脑上的端口接到容器里正在听的端口。

```bash
docker run --rm -p 8080:80 nginx:alpine
```

8080 是你电脑上的，80 是容器里 nginx 的。本仓库的 nginx 听哪一个口，由环境变量 `PORT` 决定，映射必须对上这个口。

## 初级

每天看生产镜像，就是构建、映射端口、看日志、必要时进容器瞧一眼文件。源码仍然在本机改。

### 标签是你给这次构建起的名字

`docker build -t` 把当前目录的菜谱打成一个本地镜像。

```bash
docker build -t my-app:dev .
```

末尾的 `.` 是构建上下文。本仓库单应用还要带上 `APP`，见 [和本仓库](./04-this-repo.md)。

### 上下文是发给守护进程的目录

Dockerfile 里的 `COPY` 只能拿到上下文里的文件，拿不到你电脑上的任意路径。

```bash
docker build -f Dockerfile -t my-app:dev .
```

`-f` 指定菜谱文件，上下文仍然是最后那个目录。在仓库根目录执行时，上下文就是整个仓库。

### 运行时端口用 -e 送进去

`-e` 给这一次运行增加环境变量，镜像里的模板会在启动时读它。

```bash
docker run --rm -e PORT=80 -p 8080:80 my-app:dev
```

`PORT=80` 对应 nginx 的 `listen`，`-p` 的右边也写成 80。换一个口时两边一起换。

### 还在跑的容器看 ps

默认的 `docker ps` 隐藏已经退出的容器，适合确认页面进程还在不在。

```bash
docker ps
```

PORTS 列能看到 `0.0.0.0:8080->80/tcp` 这种映射。这一列是空的，浏览器就没有路进来。

### 日志是进程的标准输出

`docker logs` 读取这个容器写下的 stdout 和 stderr，nginx 的报错在这里。

```bash
docker logs <id>
docker logs --tail 50 <id>
```

`--tail` 只看最后几行。容器秒退、页面打不开，先看这里，再决定要不要进容器。

### 进容器只为了核对文件

`docker exec` 在已经跑着的容器里再开一个进程，用来看 html 目录。

```bash
docker exec -it <id> sh
```

进去后看 `/usr/share/nginx/html` 里有没有 `index.html`。这里是排错，改完页面要重新 `docker build`。

### 停、再开、删是三件不同的事

`stop` 给主进程发停止信号，`start` 用原来的可写层再跑，`rm` 才丢掉这次运行。

```bash
docker run -d --name page -p 8080:80 nginx:alpine
docker stop page
docker start page
docker rm -f page
```

带了 `--rm` 的容器在 stop 之后已经被删掉，不能再 start。

### 名字比容器 ID 好认

`--name` 让后面的 logs、exec、rm 不用抄一长串 ID。

```bash
docker run -d --name page --rm -p 8080:80 nginx:alpine
docker logs page
```

同一个 Engine 上名字不能重复。`--rm` 和 `--name` 可以写在一起。

### 已退出的容器还在另一张表里

`docker ps -a` 包含 Exited 的行，镜像是否存在要看 `docker images`。

```bash
docker images
docker ps -a
```

页面打不开时，先分清是镜像没打成，还是容器起来了但端口没映射。退出的容器不占端口。

### 端口写反时浏览器打不开

冒号左边必须是你打算在浏览器里敲的那个口。

```bash
docker run --rm -p 8080:80 -e PORT=80 my-app:dev
```

`-p 80:8080` 会把主机的 80 转到容器的 8080。本仓库 nginx 听的是 `PORT`，和右边不一致时，连接会被拒绝。

### 容器访问自己用 127.0.0.1

容器里的 `localhost` 不指向你的笔记本，它指向容器自己的网络命名空间。

```bash
docker exec page wget -q -O- http://127.0.0.1/
```

要在容器里访问你电脑上的服务，Linux 用宿主机 IP，Desktop、Colima、OrbStack 常用 `host.docker.internal`。

### 刷新 404 时看镜像里的回退

单页应用的路径在磁盘上没有文件，要靠 nginx 把请求退回 `index.html`。

```nginx
try_files $uri $uri/ /index.html;
```

本仓库模板已经这么写。开发时的 Vite 历史回退是另一套，生产镜像不读 `vite.config`。

## 中级

交付一个能跑的前端服务时，把构建分成可缓存的层，并分清容器怎么上网、怎么被访问。

### 一条指令通常是一层

Dockerfile 从上到下执行，某一层的输入变了，它后面的缓存整段重做。

```dockerfile
FROM node:20-bookworm-slim
WORKDIR /repo
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && corepack prepare pnpm@10.13.1 --activate
```

`WORKDIR` 也是一层。本仓库用 **pnpm@10.13.1**，和 `packageManager` 对齐。

### 依赖层放在源码层前面

lockfile 没变就不要重装，页面改了只重编，这是常见的缓存顺序。

```dockerfile
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm exec turbo run build --filter=main
```

`configs/docker/Dockerfile` 在安装前已经把 `apps`、`packages`、`api`、`scripts`、`backend`、`utils`、`configs` 拷进镜像，这些目录一变，安装层会重跑。最终仍是 `pnpm exec turbo run build --filter=${APP}`，`APP` 默认 `main`。

### 多阶段把编译器留在前面

最后一次 `FROM` 决定你推上去的那份镜像，前面阶段的文件要显式 `COPY --from`。

```dockerfile
FROM node:20-bookworm-slim AS builder
FROM nginx:alpine
COPY --from=builder /repo/dist/main /usr/share/nginx/html
```

最终镜像里没有 Node。指令细节在 [Dockerfile 与 Compose](./03-dockerfile-and-compose.md)。

### dockerignore 缩小上下文

`.dockerignore` 写在上下文根目录，匹配到的路径不会发给守护进程。

```text
node_modules
.git
dist
*.md
```

依赖在镜像里用 `pnpm install --frozen-lockfile` 安装。把本机 `node_modules` 送进去会让每一次构建变慢，平台还可能不一致。

### 默认网络是 bridge

不指定网络时，容器得到自己的 IP，通过 `-p` 把端口映射到主机。

```bash
docker network ls
```

列表里有一个名为 `bridge` 的网络。静态页面对外，用它加端口映射就够。

### host 和 none 是两种极端

`host` 让容器直接用主机的网络栈，`none` 则不给网卡。

```bash
docker run --rm --network host nginx:alpine
```

`host` 在 Linux 上不再需要 `-p`，端口就是主机端口。Desktop 的 Linux 虚拟机上，这个模式的手感有限。静态站点用不上 `none`。

### 自定义 bridge 让容器用名字互访

自己建的 bridge 带内置 DNS，容器名可以当主机名。

```bash
docker network create site
docker run -d --name api --network site nginx:alpine
docker run --rm --network site curlimages/curl:8.5.0 http://api
```

Compose 会给一个项目建这样的网络。本仓库的 Compose 文件在 `configs/docker/docker-compose.yml`，单页用默认 bridge 即可。

### 环境变量可以烤进镜像

`ENV` 写在 Dockerfile 里，每次 `docker run` 都会带上，`-e` 可以在这一次覆盖它。

```dockerfile
ENV PORT=80
```

本仓库的 `PORT` 更常见的是运行时注入，用来适配 Render 或 `docker run -e`。构建参数 `ARG` 则要单独记，它不会自动变成运行时变量。

### 用 inspect 看容器 IP 和挂载

描述信息里有网络地址、环境变量和实际映射，比猜端口快。

```bash
docker inspect page --format '{{.NetworkSettings.IPAddress}} {{.HostConfig.PortBindings}}'
```

浏览器仍走 `-p` 映射到的主机端口。容器 IP 只在它所在的 Docker 网络里能直接访问。

### 从浏览器到文件是一条短路径

你打开 `localhost:8080`，Docker 把主机的 8080 转到容器正在听的口，nginx 再按根目录找文件。

```text
浏览器 :8080  →  容器里的 listen  →  /usr/share/nginx/html
```

刷新 `/main/xxx` 时，`try_files … /index.html` 让前端路由接着工作。这一步在镜像里，不在 Vite 里。

### 重启策略管的是进程退出之后

`--restart` 让 Engine 在容器退出或守护进程恢复时再把它拉起来。

```bash
docker run -d --name page --restart unless-stopped -p 8080:80 nginx:alpine
```

`unless-stopped` 表示你手动 stop 之后，不要在 Engine 重启时自动再开。单次看页面用 `--rm` 就够，这项留给要一直开着的进程。

### 只读运行能发现误写

把根文件系统设成只读，进程就只能写你明确挂进去的目录。

```bash
docker run --rm --read-only -p 8080:80 nginx:alpine
```

nginx 若还要写临时文件，会启动失败，这时再加一块 tmpfs。静态页面本身不需要往镜像里写。

## 高级

镜像要长期放在服务器上时，补上磁盘、探活、日志和谁有权跑进程。

### 命名卷把数据交给 Docker 保管

命名卷有自己的名字，容器删了，卷还在，适合数据库这类要留下的文件。

```bash
docker volume create pgdata
docker run --rm -v pgdata:/var/lib/postgresql/data postgres:16
```

`pgdata` 由 Docker 保管。静态站点没有要留的数据，不必加卷。

### 绑定挂载直接用主机上的目录

冒号左边写成主机路径时，容器看到的就是那份目录，改文件两边一起变。

```bash
docker run --rm -v "$PWD/dist/main:/usr/share/nginx/html:ro" -p 8080:80 nginx:alpine
```

`:ro` 表示容器里只读。这适合临时看一份已经构建好的 `dist`。日常改组件仍用本机 Vite，不要靠挂载源码来代替开发服务器。

### tmpfs 只活在内存里

临时目录用 tmpfs，容器停了内容就没了，也不会写进可写层。

```bash
docker run --rm --tmpfs /tmp -p 8080:80 nginx:alpine
```

缓存和锁文件可以放这里。用户上传不要放 tmpfs，重启即丢。

### 卷的清单和容器的清单也是分开的

匿名卷没有你起的名字，容器删了之后它可能还在，占着磁盘。

```bash
docker volume ls
docker volume rm pgdata
```

排障时先 `docker volume ls`，确认有没有忘了的卷。删卷会删掉里面的文件。

### 健康检查问的是页面还听不听

`HEALTHCHECK` 按间隔在容器里执行一条命令，状态会出现在 `docker ps` 的 STATUS 里。

```dockerfile
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -q -O- http://127.0.0.1/ || exit 1
```

退出码 0 是健康。这条从 Engine **1.12** 起可用，并且要求镜像里有 `wget` 或 `curl`。本仓库 `configs/docker/Dockerfile` 没有写它；集群里对应的是探针，见 [Kubernetes](../kubernetes/)。

### 日志默认落在本机 json 文件

不改驱动时，`docker logs` 读的就是这份 json 文件，可以按时间截取。

```bash
docker logs --tail 100 --since 10m page
```

日志驱动换成 syslog 或其他之后，`docker logs` 可能不再有内容。前端镜像保持默认即可，把 nginx 的错误留在标准错误输出。

### 生产进程换成非 root

`USER` 让后面的进程不再是 root。很多官方 nginx 镜像已经有自己的用户惯例。

```dockerfile
USER nginx
```

放在 `CMD` 之前。若进程还要绑定 80 这种低位端口，要先确认镜像允许这个用户听这个口。本仓库运行阶段使用 `nginx:alpine` 的默认用户设置。

### 挂上 docker.sock 等于交出控制权

把 `/var/run/docker.sock` 挂进容器，容器里的进程就能操纵宿主机上的 Docker。

```bash
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock docker:cli docker ps
```

这是高权限依赖，CI 里要单独看待。静态页面的镜像不需要这条挂载。

### 推上去的标签用不会被覆盖的名字

`latest` 只是一个普通标签，节点或本机可能一直用缓存里的旧层。

```bash
docker tag my-app:dev registry.example.com/private/main:abc1234
```

`abc1234` 用 git sha 这类一次性的值。本机调试可以继续用 `:dev`。

### 构建密钥不要写进 ENV

密码和 token 写进 `ENV` 或 `COPY` 进文件，会留在某一层里，拉到镜像的人都能看到。

```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc pnpm install --frozen-lockfile
```

这行需要 BuildKit（Engine **≥23** 默认开启）。本仓库按 lockfile 安装，公开依赖用不到密钥挂载。

### 看磁盘被谁占着

层、卷、构建缓存是三笔账，页面镜像变大时先分开看。

```bash
docker system df
```

构建缓存大，是因为旧的层还留着。清理用 `docker builder prune`，它删的是缓存，不是你打过标签的镜像。删镜像用 `docker image rm`，确认没有容器还在引用它。

### 一份静态镜像的最小运行

把上面收成一次运行：只映射端口、注入 `PORT`、不挂卷、不挂 sock。

```bash
docker run --rm --name page -e PORT=80 -p 8080:80 my-app:dev
```

浏览器看 `http://localhost:8080`，日志看 `docker logs page`，文件看 `docker exec page ls /usr/share/nginx/html`。需要副本和域名时，把同一份镜像交给 [Kubernetes](../kubernetes/) 或 [k3s](../k3s/)。

## 看完你应该能

- 用 `docker run --rm -p 8080:80 nginx:alpine` 在本机打开欢迎页
- 说清删容器之后镜像还在，可写层会消失
- 用 `docker ps`、`docker logs`、`docker exec` 判断页面为什么没出来
- 写出「先 lockfile、再 install、再源码」的层顺序，并解释缓存
- 用 bridge 映射端口，用自定义网络让容器按名字互访
- 区分命名卷、绑定挂载和 tmpfs，并判断静态前端用不上要留下的数据
- 给镜像加上健康检查，并用不会被覆盖的标签引用它
