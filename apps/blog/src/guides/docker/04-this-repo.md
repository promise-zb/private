# 4. 和本仓库

本仓库是前端 monorepo，**用 Docker 只做生产镜像**，开发仍是本机 Node + Vite。没有 `docker-compose.yml`，也没有 k8s 清单。

## 入门

Docker 在这里只回答一件事：页面构建完以后，用什么文件对外提供。根目录 `Dockerfile` 打**一个**子应用；整站另有文件。

先打默认的 `main`：

```bash
docker build --build-arg APP=main -t private-main:dev .
```

`APP` 不传也是 `main`。得到的镜像是 `private-main:dev`，里面是 nginx 和 `dist/main`，不是 Vite 开发服务器。

## 初级

两阶段各自干什么，对着仓库改的时候就看这两段。

1. **builder**：`node:20-bookworm-slim`。`corepack` 启用 **pnpm@10.13.1**（对齐 `packageManager`），拷 lockfile，然后 `pnpm install --frozen-lockfile`，再 `pnpm exec turbo run build --filter=${APP}`。
2. **runtime**：`nginx:alpine`。把 `/repo/dist/${APP}` 拷到 html 目录。`nginx.conf.template` 用 `envsubst` 把 **`${PORT}`** 写进 `listen`，用来适配 Render 一类平台注入的端口。

本机看这个单应用：

```bash
docker run --rm -e PORT=80 -p 8080:80 private-main:dev
```

`http://localhost:8080` 是该应用的页面。SPA 刷新靠模板里的 `try_files … /index.html`。

换一个子应用名：

```bash
docker build --build-arg APP=login -t private-login:dev .
```

拷贝的是 `dist/login`。标签随你起名，`APP` 决定 Turbo 过滤哪一个包。

看镜像里有没有 Node（应该没有）：

```bash
docker run --rm private-main:dev nginx -v
```

打印的是 nginx 版本。运行时镜像没有 `pnpm`，也没有源码。

最常见的一个错：用根 `Dockerfile` 去发整站。qiankun 生产 base 是 `/main/`、`/login/` 等，发布物是整棵 `dist/`。根文件只把 `dist/${APP}` 放到站点根，路径对不上。

## 中级

浏览器要的是静态 JS/CSS/HTML，Node 只在构建机需要。最终镜像小，攻击面也小。构建命令和 CI、本机的 `turbo run build` 是同一条路径，本地能编过，镜像里也能编过。OpenAPI 生成等依赖 Turbo 的 `^generate`，不要绕过 Turbo 只跑单个 app 的 `build`。

整站用 [`Dockerfile.cvm`](../../Dockerfile.cvm)：`pnpm run build` 加 `postbuild`，拷贝整棵 `/repo/dist`。

```bash
docker build -f Dockerfile.cvm -t private-site:dev .
docker run --rm -e PORT=80 -p 8080:80 private-site:dev
```

什么时候用根 `Dockerfile`：只发布一个应用，或 Render 那种单应用布局。什么时候改用 `Dockerfile.cvm`：腾讯云上要整站，路径是 `/main/`、`/login/`。推 TCR、在 CVM 上 `-e PORT=80 -p 80:80` 的步骤见 **[docs/tencent-cvm-docker.md](../../docs/tencent-cvm-docker.md)**。什么时候别用 Docker：日常改代码，继续本机 `pnpm` 和 Vite。

## 高级

以后要进集群，再做这两件。现在镜像只在本机或单台 CVM 上跑的话，用不上也没关系。

推一个不会被覆盖的标签：

```bash
docker tag private-site:dev registry.example.com/private/site:abc1234
docker push registry.example.com/private/site:abc1234
```

然后在 k3s / k8s 里写 Deployment 和 Service。入口用 Traefik（k3s 默认）或 Ingress / Gateway API，写法见 [kubernetes](../kubernetes/) 与 [k3s](../k3s/)。

集群节点不必装 Docker，装 containerd 即可。本机的 Docker 或 Desktop 只负责 `build` 和 `push`。不要把 `vite dev` 放进镜像，也不要在前端镜像里再装 kubectl。

## 看完你应该能

- 用 `docker build --build-arg APP=main -t private-main:dev .` 打出单应用镜像
- 用 `-e PORT=80 -p 8080:80` 在本机打开，并知道刷新靠 `try_files … /index.html`
- 说清 builder 用 `pnpm@10.13.1` 和 Turbo，runtime 只有 nginx
- 整站改打 `Dockerfile.cvm`，因为生产 base 是 `/main/`、`/login/`
- 指出本仓库没有 Compose，也还没有 k8s 清单
