# Rolldown

**定位：** 用 Rust 写的打包器，插件 API 对齐 Rollup，速度接近 esbuild。VoidZero / Vite 团队主导。Vite 8 默认的生产打包和依赖预构建都是它。本仓库的 `build.rolldownOptions` 就是在配它。

Rolldown 是 Rollup 的后继。Vite 管应用开发服务器，并在 8 里调用 Rolldown。Webpack 是更早的应用打包器。Rollup 仍然用来打库。tsup 是包在 esbuild 和 Rollup 插件之上的库打包命令，不是 Rolldown 的外壳。

官方：[rolldown.rs](https://rolldown.rs/)

| | 文档 |
| --- | --- |
| 1 | [版本与关系](./01-version-timeline.md) |
| 2 | [概念、配置、和 Rollup/Vite](./02-concepts.md) |

## 入门

先读版本那篇。这一步只要会把「Vite 8」和「默认引擎是 Rolldown」对上，知道不必再装 `rolldown-vite`。

```bash
vite --version
```

看到 8.x，生产构建和依赖预构建就走 Rolldown。转换走同家族的 Oxc。

## 初级

再读概念篇的前半。这一步只要会在 Vite 配置里找到 `build.rolldownOptions`，并改文件名或一个简单的 `manualChunks`。日常不要执行 `npx rolldown`。

```ts
build: {
  rolldownOptions: {
    output: { chunkFileNames: 'js/[name]-[hash].js' },
  },
}
```

生产 chunk 的名字带 hash。内容变了，地址才变。

```bash
vite --force
```

依赖升级后页面仍是旧模块时，用它丢掉 `node_modules/.vite` 里的预构建。

**最常见的错：** 在 Vite 8 里继续写 `build.rollupOptions`。新代码写 `rolldownOptions`。

## 中级

概念篇的项目配置那一层，只要会判断拆包该写在应用里，还是已经交给 `@packages/vite-build-utils` 的 `appManualChunks`。本仓库 `apps/main/vite.config.ts` 用的是后者。

```ts
manualChunks: { 'react-vendor': ['react', 'react-dom'] }
```

React 单独成块。什么时候用：生产包里的 React 大到值得长期缓存。什么时候别动：已经有 `appManualChunks` 时，改那个函数，不要再写一份对象盖掉它。

## 高级

独立 CLI、`rolldown.config.js`、以及还在实验的 Module Federation，都是以后打库或做工具链时才看。应用开发继续改 Vite 配置。现在用不上也没关系。

```bash
rolldown -c rolldown.config.js
```

这会按一份类似 Rollup 的配置打库。本仓库应用不走这条命令。

## 看完你应该能

- 说明 Vite 8 的生产打包和依赖预构建是 Rolldown。
- 在 `vite.config.ts` 里写出 `build.rolldownOptions`，而不是新代码继续用 `rollupOptions`。
- 用 `manualChunks` 把 React 拆出去，或指出仓库已有的 `appManualChunks`。
- 清掉 `node_modules/.vite` 里过期的预构建缓存。
- 知道独立的 `rolldown` CLI 可以先不学。
