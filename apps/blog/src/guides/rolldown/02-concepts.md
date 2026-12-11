# 2. 概念、配置、和 Vite 8

Rolldown 是 Rust 写的 Rollup 后继：插件钩子对齐 Rollup，速度接近 esbuild。在本仓库里，你通过 Vite 8 用到它。生产打包和 `node_modules` 的预构建都是这条链。转换是 Oxc，不是再默认走 esbuild。

## 入门

做 Vite 应用时用它，但日常不必执行 `npx rolldown`。打开 `vite.config.ts`，只写打包器那一段：

```ts
export default {
  build: {
    rolldownOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
        },
      },
    },
  },
};
```

`vite build` 之后，React 进单独的块，业务代码和它分开缓存。

对着 `dist` 可以核对三样东西：业务入口一个文件，`react-vendor` 另一个文件，懒加载页面再是单独的 chunk。hash 来自内容。只改业务组件时，vendor 文件名可以不变，用户就不用重新下载 React。

开发时不要到 `dist` 里找这次改动。`vite` 仍按模块把源码交给浏览器。Rolldown 在开发期只做依赖预构建，结果在 `node_modules/.vite`。没换依赖就会复用。升级了 `react` 却还看到旧接口，清这个目录，不要先改 `manualChunks`。

`manualChunks` 写包名，不写每个页面的路径。页面用动态 `import()` 就会自己拆出去。把所有页面都写进 `manualChunks`，缓存会碎，一次发版要下很多小文件。

开发服务器仍然是 Vite：浏览器按 ESM 要源码，改组件走 HMR。Rolldown 在开发期负责把依赖预构建成少量 ESM，在生产期负责把应用打进 `dist/`。Vite 2 到 7 这两件事分别是 esbuild 和 Rollup。看到旧配置里的 `rollupOptions`，先确认 Vite 是不是 8。

本仓库 `apps/main/vite.config.ts` 已经在用这种出口，拆包函数来自 `@packages/vite-build-utils` 的 `appManualChunks`。读那个文件时，你看到的对象或函数，就是在配 Rolldown。

## 初级

每天会改的是块名字、文件名、过期缓存。插件坏了再查兼容，不要先换打包器。

**依赖拆块**

```ts
output: {
  manualChunks: { 'react-vendor': ['react', 'react-dom'] },
}
```

React 打进 `react-vendor`，业务包变小，React 可以长期缓存。

**产物文件名**

```ts
output: {
  chunkFileNames: 'js/[name]-[hash].js',
}
```

chunk 落在 `js/` 下，文件名带 hash。内容变了，浏览器才会重新下载。

**预构建过期**

```bash
vite --force
```

升级依赖后页面还是旧模块时，用它丢掉 `node_modules/.vite` 里的预构建缓存再启动。

**最常见的错：** 新代码仍写 `build.rollupOptions` 或 `optimizeDeps.esbuildOptions`。Vite 8 写 `build.rolldownOptions` 和 `optimizeDeps.rolldownOptions`。旧键会自动映射一段时间，并提示弃用。映射期能跑，不代表你该继续写旧键。

多数 Rollup 插件的 `resolveId`、`load`、`transform` 还能用。插件如果依赖 Rollup 的内部对象或只存在于 JS 实现里的细节，会在 8 上失败。先对官方迁移表，不要先把 Vite 降回 7。

`manualChunks` 可以是对象，也可以是函数。函数签名以当前安装的 `rolldown` / `vite` 类型为准。本仓库两种都有。类型报错时改到和类型一致，不要同时留两套互相覆盖的拆包。

## 中级

真正上线的应用，把文件名和拆包写在一处。15 行以内：

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
        },
        chunkFileNames: 'js/[name]-[hash].js',
      },
    },
  },
});
```

- `rolldownOptions`：只覆盖打包器选项，开发服务器的端口和代理仍写在 `server`。
- `manualChunks`：按包名把稳定的大依赖拆出去。
- `chunkFileNames`：异步块和拆出来的块都用这个模板。入口文件名如果也要改，再用 `entryFileNames`，没有需求就别加。

和另外两个打包器的位置：

| | Rollup 4 | esbuild | Rolldown |
| --- | --- | --- | --- |
| 语言 | JS | Go | Rust |
| 插件生态 | 最成熟（库） | 自己一套 | 走 Rollup 模型 |
| Vite 里 | 7 及以前生产 | 7 及以前预构建+minify | **8 默认全程** |
| 拆 chunk | 强 | 弱一些 | 对齐 Rollup 并增强 |

什么时候用上面这份配置：Vite 8 应用的生产包太大，你要指定 React 单独成块，并统一 hash 文件名。什么时候别动：`apps/main/vite.config.ts` 已经通过 `appManualChunks` 拆过。再写一个 `manualChunks` 对象会盖掉工具函数。应用还小、网络里也没有一份特别大的 vendor 时，留空即可。打库不要为了这份应用配置去跑 Rolldown，库继续用 Rollup 或 tsup，除非你在做独立 CLI 实验。

预构建没有报错时，不要写 `optimizeDeps.rolldownOptions`。minify 在 Vite 8 也落在这条链上，不要再按 Vite 7 的习惯指定 esbuild 压缩。

## 高级

脱离 Vite、单独打一个库时，才用 CLI。应用开发用不上也没关系。

```js
export default {
  input: 'src/index.ts',
  output: { file: 'dist/index.js', format: 'esm' },
  external: ['react'],
  plugins: [],
};
```

保存为 `rolldown.config.js` 后执行：

```bash
rolldown -c rolldown.config.js
```

`input`、`output`、`external`、`plugins` 大体抄 Rollup。`external` 让 React 留在包外面。这不是本仓库应用的构建命令，仓库里也没有要求你新增这个文件。

后面才可能开的能力还有更灵活的 chunk、模块级持久缓存、Module Federation、full bundle mode。它们还在 Vite 文档稳定之前，应用里先别开。插件要自己写时，按 Rollup 的 `resolveId` / `load` / `transform` 写；Vite 独有的开发服务器中间件仍然放在 Vite 插件的 `configureServer`，不要指望 Rolldown 配置去挂端口。

## 看完你应该能

- 在 Vite 配置里用 `manualChunks` 把 React 拆成单独的块。
- 用 `chunkFileNames` 给产物加上 hash 路径。
- 依赖更新后执行 `vite --force`，清掉 `node_modules/.vite`。
- 判断该改 `appManualChunks`，还是不要再写第二份 `manualChunks`。
- 知道独立的 `rolldown -c` 是打库实验，当前应用可以不用。
