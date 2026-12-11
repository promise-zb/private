# Vite

**定位：** 前端开发服务器 + 生产打包的胶水层。开发时用原生 ESM，几乎不打包源码；生产再打包。本仓库是 **Vite ^8**：生产和依赖预构建走 **Rolldown**，转换走 **Oxc**，不再默认 esbuild + Rollup。

五个工具各管一截：Vite 管应用的开发服务器（本仓库也用它做生产打包）。Webpack 是更早的应用打包器。Rollup 打库。Rolldown 是 Rust 写的 Rollup 后继。tsup 是包在打包器上面的库打包命令。细节以这篇和另外四篇开头的定位为准。

官方：[vite.dev](https://vite.dev/)

| | 文档 |
| --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) |
| 2 | [开发与生产](./02-dev-and-build.md) |
| 3 | [配置、插件、本仓库](./03-config-and-repo.md) |

## 入门

先读时间线。这一步只要会认版本：根上的 `vite: ^8.0.1` 对上表里的 **8.0**，就知道该写 `rolldownOptions`，别抄 7 以前的 `rollupOptions`。

```bash
vite
```

开发服务器起来后，浏览器按模块要源码，页面能打开。

## 初级

再读[开发与生产](./02-dev-and-build.md)。这一步只要会分清两件事：开发几乎不打包源码，`vite build` 才把应用打进 `dist/`。端口、`/api` 代理、`VITE_` 变量、`base` 会在这篇里改到。

```bash
vite build
```

`dist/` 里出现带 hash 的 JS 和 CSS，这就是要部署的包。

```ts
const api = import.meta.env.VITE_API_URL;
```

只有 `VITE_` 开头的变量会进浏览器。密钥不要用这个前缀。

**最常见的错：** 还按 Vite 7 改 `build.rollupOptions`。本仓库是 8，新代码写 `rolldownOptions`。

## 中级

最后读[配置、插件、本仓库](./03-config-and-repo.md)。这一步只要会打开 `apps/*/vite.config.ts`，找到 `plugins`、`base`、`resolve.alias`、`server.proxy`。拆包若已经走 `@packages/vite-build-utils` 的 `appManualChunks`，就不要在每个应用里再写一套。

```ts
export default {
  base: '/',
  server: { port: 9000 },
};
```

本地主应用从 9000 提供页面，资源前缀是 `/`。生产的 `base` 才是 `/main/` 这类子路径。什么时候用：你在改某个应用的端口、别名或 `base`。什么时候别动：拆包已经交给 `appManualChunks`。

## 高级

配置那篇后半的自定义插件、`build.lib`、`build.ssr` 可以先跳过。应用开发用官方的 `@vitejs/plugin-react` 就够。子应用要当 qiankun 微应用时，再看 `vite-plugin-qiankun`。现在用不上自己写插件也没关系。

```ts
export default {
  build: { sourcemap: true },
};
```

构建若要对照源码排错，打开 sourcemap；平常发布可以关着。

## 看完你应该能

- 按上表顺序读完三篇，并说清本仓库是 Vite 8，打包引擎是 Rolldown。
- 在应用目录执行 `vite`，在浏览器里打开开发服务器。
- 执行 `vite build`，在 `dist/` 里找到带 hash 的产物。
- 指出 `vite.config.ts` 里端口、代理、`base`、别名各写在哪。
- 决定拆包该不该动，还是继续用现成的 `appManualChunks`。
