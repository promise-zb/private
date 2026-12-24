# 4. 和本仓库

本仓库是前端 monorepo。开发仍是本机 Node + Vite。线上站点走 Cloudflare Workers 和 GitHub Pages，产物是根目录的 `dist/`。仓库里没有 Dockerfile、Compose 或 nginx 模板。镜像、层和 Compose 的读法在 [概念](./02-concepts.md) 与 [Dockerfile 与 Compose](./03-dockerfile-and-compose.md)。

## 入门

Docker 教程回答的是：页面构建完以后，别人怎么用镜像把静态文件交出去。本仓库当前不走这条路。

### 先看本仓库怎么构建

```bash
pnpm exec turbo run build --filter=main
```

这条和线上构建走同一条 Turbo 路径。OpenAPI 生成挂在依赖任务上，所以要用 Turbo，而不是绕开它只跑子应用的 `build`。

### 开发不进生产包

改组件、看热更新，继续本机的 Node 和 Vite。生产包里没有 `vite dev`。

```bash
pnpm run build
pnpm run postbuild
```

全量构建后再跑 `postbuild`，根目录才会有 `index.html` 和 `404.html`。

### 线上怎么发出去

Cloudflare Workers 读 `configs/wrangler.jsonc`，把 `dist/` 当静态资源。GitHub Pages 把同一份 `dist/` 发到 `promise-zb.github.io`。

```text
pnpm build + postbuild
  → dist/
  → Cloudflare Workers
  → GitHub Pages
```

## 初级

对着仓库看的时候，先分清「本机开发」「线上静态资源」「别人项目里的镜像」。

### 本机继续用 Vite

```bash
pnpm dev
```

交互式选择应用后启动。端口和路径以各应用自己的 Vite 配置为准。

### qiankun 生产路径带前缀

生产 base 是 `/main/`、`/login/` 等。`dist/` 下面按应用分目录，刷新子路径时由 Workers 或 Pages 回退到入口页。

### 别人的前端镜像通常是两阶段

如果以后要打镜像，常见写法是 builder 用 Node 编页面，runtime 用 nginx 只收静态文件。

```dockerfile
FROM node:24-bookworm-slim AS builder
FROM nginx:alpine
```

最终镜像只有第二阶段。Node 只在构建阶段出现。本仓库当前没有这份菜谱。

## 中级

线上交付已经闭环。Docker 这一层只用来对照别人的项目。

### Turbo 会先做依赖包的生成

```bash
pnpm exec turbo run build --filter=login
```

不要改成只进入某一个 app 目录执行 `pnpm build`。本地能编过、线上失败，先核对是不是绕开了 Turbo。

### 单应用部署仍走现有流水线

GitHub Pages 的手动范围可以只发一个子应用。Cloudflare 前端是整站构建。细节见仓库里的 `docs/github-pages-deploy.md` 和 `docs/cloudflare-deploy.md`。

### 仓库里也没有集群清单

Deployment、Service、Helm chart 都还没进仓库。见 [Kubernetes](../kubernetes/) 与 [k3s](../k3s/)。

## 高级

镜像要离开本机时，标签、架构和集群上的运行时才接得上。本仓库当前把 `dist/` 交给 Workers 和 Pages。

### 不要把开发服务器打进生产

`vite` 的开发命令依赖本机文件监听和未打包的模块。

```bash
pnpm exec vite
```

这条在本机跑。看生产包时用已经构建好的 `dist/`。

## 看完你应该能

- 说清本仓库开发用 Vite，线上用 Cloudflare Workers 和 GitHub Pages
- 用 Turbo 构建某一个子应用，并知道全量构建后还要 `postbuild`
- 指出仓库里没有 Dockerfile、Compose、nginx 模板和 k8s 清单
- 读懂别人项目里两阶段前端镜像的形状
