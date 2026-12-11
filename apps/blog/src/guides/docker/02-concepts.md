# 2. 镜像、容器、网络、存储

Docker 解决的是：**同一份构建产物，在任何装了兼容运行时的机器上以隔离进程跑起来。** 对写前端的人，就是把 `pnpm build` 得到的静态文件和 nginx 封成一个包，换一台机器也能打开同一个页面。

开发仍是本机 Node + Vite。下面的命令只在你要看「生产包长什么样」时才用。Kubernetes 怎么管很多容器，这篇不展开。

## 入门

镜像是只读的分层文件，加上元数据：默认用户、入口命令、环境变量。用 tag 引用，例如 `nginx:alpine`、`node:20-bookworm-slim`。容器是这份只读文件上面再叠一层可写层，然后真正跑起进程。删容器默认不删镜像。

先跑一个官方页面，确认本机 Docker 能把端口送出来：

```bash
docker run --rm -p 8080:80 nginx:alpine
```

浏览器打开 `http://localhost:8080` 能看到 nginx 欢迎页。`--rm` 表示这个容器一停就删掉，镜像 `nginx:alpine` 还留在本机，下次不用重新拉。

同一个 tag 可以被很多容器共用。第一次会下载各层，第二份 `nginx:alpine` 就很快，因为只读层能共享。tag 是名字，删掉容器不会把这个名字背后的层一起删掉。本仓库构建阶段用 `node:20-bookworm-slim`，跑起来的阶段用 `nginx:alpine`：Node 只负责把页面编出来。

| 层 | 里面有什么 |
| --- | --- |
| 镜像层 | 只读，可共享。例如 `nginx:alpine` 的各层 |
| 可写层 | 这个容器运行时改过的文件，随容器删除 |
| 进程 / 网络 / 挂载 | 真正跑起来的 nginx，以及端口和卷 |

`-p` 的写法是 `主机端口:容器端口`。8080 是你电脑上的，80 是容器里 nginx 在听的。本仓库的 nginx 听哪一个口，由环境变量 `PORT` 决定，映射必须对上这个口。

## 初级

每天看生产镜像，就是构建、映射端口、看日志、必要时进容器瞧一眼文件。源码仍然在本机改。

打标签并构建（在仓库根目录）：

```bash
docker build -t my-app:dev .
```

当前目录成了构建上下文，Dockerfile 在这个上下文里执行。本仓库单应用镜像会带上 `APP`，见后面的篇章；这里先记住「标签是你给镜像起的名字」。

跑起来并指定本仓库那种端口：

```bash
docker run --rm -e PORT=80 -p 8080:80 my-app:dev
```

`-e` 把 `PORT` 放进容器。模板会在启动时把监听口写成这个值。

看还在跑的容器，以及它打印了什么：

```bash
docker ps
docker logs <id>
```

容器秒退、页面打不开，先看日志里的 nginx 报错。

确认静态文件有没有拷进去：

```bash
docker exec -it <id> sh
```

进去后看 html 目录里有没有 `index.html`。这是排错，不是改代码的地方；改完要重新 `build`。

最常见的一个错：端口写反，或刷新 SPA 出现 404 就去改 Vite。`-p 80:8080` 会把主机的 80 转到容器的 8080，和 nginx 实际监听对不上。SPA 刷新要靠镜像里的 `try_files … /index.html`，本仓库模板已经这么写。另一个紧挨着的坑：容器里访问 `localhost` 是容器自己。容器要访问你电脑上的服务，Linux 用宿主机 IP，Desktop 常用 `host.docker.internal`。

镜像列表和容器列表是两份清单。`docker images` 看的是只读包还在不在，`docker ps -a` 才连同已退出的容器一起看。页面打不开时，先分清是镜像没打成，还是容器起来了但端口没映射。退出的容器不占端口，但可写层还在，直到你 `docker rm`。

本仓库运行阶段选 `nginx:alpine`，是因为浏览器要的是静态文件，不需要把 `node:20-bookworm-slim` 留在最终镜像里。构建阶段那一层再大，只要没有 `COPY --from` 把它带出来，就不会进你推上去的包。

## 中级

交付一个能跑的前端服务时，把构建分成可缓存的层：依赖没变就不要重装，源码变了只重编，最后镜像里只留静态文件。

```dockerfile
FROM node:20-bookworm-slim AS builder
WORKDIR /repo
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && corepack prepare pnpm@10.13.1 --activate
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm exec turbo run build --filter=main
FROM nginx:alpine
COPY --from=builder /repo/dist/main /usr/share/nginx/html
```

每一条指令通常是一层，**从上到下**，某一层变了，它后面的缓存整段失效。所以上面先拷 lockfile 再安装，页面改动不会每次重装依赖。本仓库根 `Dockerfile` 就是这个顺序，并用 `pnpm exec turbo run build --filter=${APP}`。`APP` 默认 `main`。

什么时候用：要一份没有 Node、没有源码的生产镜像，交给 CI 或一台只装了运行时的机器。什么时候别用：本地改组件。Vite 的热更新不在容器里做。也别为了「先感受多容器」去写 Compose——本仓库没有 `docker-compose.yml`。

构建上下文会整包发给守护进程。`.dockerignore` 的作用和 `.gitignore` 类似，把 `node_modules`、`.git` 排除掉，上下文才不会又大又慢。依赖是在镜像里用 `pnpm install --frozen-lockfile` 装的，把本机的 `node_modules` 送进去只会让每一次构建变慢，而且平台还可能不一致（Mac 上编出来的原生模块，Linux 容器里用不上）。镜像里的发行版只是用户空间：容器共享宿主机内核（namespaces + cgroups），不是一台完整虚拟机。Linux 宿主机上不能跑 Windows 容器。Mac 能跑 Linux 容器，是因为 Engine 跑在 Linux 虚拟机里（Desktop / Colima / OrbStack / Rancher Desktop），命令一样，磁盘和端口的手感不完全一样。

网络只要先记住默认的 bridge：容器有自己的 IP，`-p` 把端口映射到主机。几个容器要互相叫名字时，用自定义 bridge，容器名可以当 DNS；Compose 会给项目建一个。静态页面对外，用默认 bridge 加端口映射就够。

| 模式 | 用途 |
| --- | --- |
| bridge | 默认；端口映射到主机 |
| host | 共用主机网络栈（Linux；Desktop 上行为有限） |
| none | 无网 |
| 自定义 bridge | Compose / 多容器互访 |

从浏览器到文件，默认 bridge 上是这条路：你打开 `localhost:8080`，Docker 把主机的 8080 转到容器的 80，容器里的 nginx 按 `try_files` 找 html 目录。刷新 `/main/xxx` 时，若配置把找不到的路径退回 `index.html`，前端路由才能接着工作。这一步发生在镜像里，不是 Vite 开发服务器。

## 高级

镜像要长期放在服务器上时，再补持久化和密钥。只发静态页面的话，现在用不上也没关系。

密钥不要 `COPY` 进镜像，也不要写成 `ENV PASSWORD=`。BuildKit 可以让某一次 `RUN` 临时看到密钥：

```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \
    pnpm install --frozen-lockfile
```

这条需要 BuildKit（Engine **≥23** 默认开启）。密钥不会留在最终层。本仓库按 lockfile 安装，一般用不上这条。

容器可写层随容器删掉。数据要留下，按下表选一种：

| 方式 | 特点 |
| --- | --- |
| **named volume** | Docker 管目录；适合数据库数据 |
| **bind mount** | 挂主机路径；适合开发时挂源码 |
| tmpfs | 内存，重启丢失 |

命名卷一例：

```bash
docker run --rm -v pgdata:/var/lib/postgresql/data postgres:16
```

`pgdata` 由 Docker 保管，适合数据库。开发时想挂源码，用 bind mount（主机路径挂进容器）。临时文件用 tmpfs。静态站点没有要留的数据，不必加卷。匿名卷容易忘，排障时先 `docker volume ls`。

另外两件生产习惯，现在可以只记住名字。tag 用 git sha 或版本号，别用 `latest` 当生产标签，否则以为更新了，机器上还是旧层。生产阶段尽量非 root；nginx 镜像有自己的惯例用户。把 `docker.sock` 挂进容器，等于把宿主机的 Docker 控制权交出去，CI 里要当高权限依赖。

## 看完你应该能

- 用 `docker run --rm -p 8080:80 nginx:alpine` 在本机打开欢迎页
- 说清删容器之后镜像还在，可写层会消失
- 用 `docker ps`、`docker logs`、`docker exec` 判断页面为什么没出来
- 写出「先 lockfile、再 install、再源码」的层顺序，并解释缓存
- 判断静态前端用不上卷，密钥不写进镜像层
