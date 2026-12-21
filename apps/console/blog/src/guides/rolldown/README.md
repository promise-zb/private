# Rolldown

**定位：** 用 Rust 写的打包器，插件 API 对齐 Rollup，速度接近 esbuild。VoidZero / Vite 团队主导。Vite 8 默认的生产打包和依赖预构建都是它。本仓库的 `build.rolldownOptions` 就是在配它。

Rolldown 是 Rollup 的后继。Vite 管应用开发服务器，并在 8 里调用 Rolldown。Webpack 是更早的应用打包器。Rollup 仍然用来打库。tsup 是包在 esbuild 和 Rollup 插件之上的库打包命令，不是 Rolldown 的外壳。

官方：[rolldown.rs](https://rolldown.rs/)

| | 文档 |
| --- | --- |
| 1 | [版本与关系](./01-version-timeline.md) |
| 2 | [概念、配置、和 Rollup/Vite](./02-concepts.md) |

根 `package.json` 的 `vite` 是 `^8.0.1`。应用目录的脚本仍是 `dev`（`vite`）、`build`（先 `emit_deploy_tag_env.mjs`，再 `tsc -b`，再 `vite build`）、`preview`（`vite preview`）。仓库没有单独的 `rolldown` 脚本。日常改 `apps/console/*/vite.config.ts` 里的 `build.rolldownOptions`。

## 入门

### 把 Vite 8 和默认引擎对上

先读版本那篇。Vite 8 的生产和依赖预构建是 Rolldown，不必再装 `rolldown-vite`。

```bash
vite --version
```

看到 8.x，转换走同家族的 Oxc。开发服务器仍是 Vite。

### 配置写在 Vite 里

生产 chunk 的名字交给 `build.rolldownOptions`。

```ts
build: {
  rolldownOptions: {
    output: { chunkFileNames: 'js/[name]-[hash].js' },
  },
}
```

本仓库各应用都写了这层，另外还有 `entryFileNames`、`assetFileNames` 和 `manualChunks`。

### 和 Rollup 相同的那几个字段

库配置里常见的 `input`、`output`、`external`、`plugins`，Rolldown 按同一套名字收。

```js
export default {
  input: 'src/index.ts',
  output: { file: 'dist/index.js', format: 'esm' },
  external: ['react'],
};
```

应用不要另存一份 `rolldown.config.js`。同样的意图写进 `build.rolldownOptions`。这段是教学形状，本仓库没有这个文件。

### 预构建缓存

依赖升级后页面仍是旧模块时，丢掉预构建结果再启动。

```bash
vite --force
```

缓存目录是 `node_modules/.vite`。Rolldown 在开发期做的是这件事，源码仍由浏览器按 ESM 来要。

## 初级

### 新代码写 rolldownOptions

再读概念篇的前半。Vite 7 及以前的生产字段叫 `build.rollupOptions`。

```ts
build: { rolldownOptions: { output: {} } }
```

旧键还会映射一阵，随后弃用。本仓库的配置已经是新键。

### manualChunks

把稳定的大依赖拆出去，业务变了用户可以继续用缓存里的那一块。

```ts
manualChunks: { 'react-vendor': ['react', 'react-dom'] }
```

本仓库没有写这个对象。每个应用写的是 `manualChunks: appManualChunks`。函数在 `packages/vite-build-utils/manual_chunks.mjs`。

### 文件名模板

内容变了，地址才变。

```ts
output: {
  entryFileNames: 'jse/index-[name]-[hash].js',
  chunkFileNames: 'js/[name]-[hash].js',
  assetFileNames: '[ext]/[name]-[hash].[ext]',
}
```

这三行是本仓库真实在用的模板。入口进 `jse/`，异步块进 `js/`。

### 预构建选项的新字段

`optimizeDeps.esbuildOptions` 在 8 里改成 `optimizeDeps.rolldownOptions`。

```ts
optimizeDeps: { rolldownOptions: {} }
```

没有预构建报错就留空。本仓库只有 login 写了 `optimizeDeps.include`，没有填 `rolldownOptions`。

**最常见的错：** 在 Vite 8 里继续写 `build.rollupOptions`。新代码写 `rolldownOptions`。

## 中级

### 拆包改函数，不改每个应用

概念篇的项目配置那一层，要会判断拆包该写在应用里，还是已经交给 `appManualChunks`。

```ts
import { appManualChunks } from '@packages/vite-build-utils';

manualChunks: appManualChunks
```

`apps/console/main/vite.config.ts` 和其余子应用都是这一行。React、`react-dom`、`scheduler` 进 `react-vendor`，其余 `node_modules` 进 `vendor`。再写一个对象会盖掉函数。

### 开发和生产各用它做什么

开发时浏览器按模块要 `/src/...`。Rolldown 把依赖预构建成少量 ESM。

```bash
vite build
```

生产才把应用打进 `build.outDir`。本仓库是仓库根的 `dist/<应用名>/`。Vite 2 到 7 这两件事分别是 esbuild 和 Rollup。

### 插件钩子沿用 Rollup 的名字

多数 Rollup 插件的 `resolveId`、`load`、`transform` 还能用。

```ts
{
  name: 'demo',
  transform(code, id) {
    return null;
  },
}
```

插件如果依赖 Rollup 的内部对象，会在 8 上失败。先对官方迁移说明，不要先把 Vite 降回 7。

### 转换不是 Rolldown 的活

源码里的 TypeScript 和 JSX 由 Oxc 转。打包才是 Rolldown。

```ts
export default { oxc: {} };
```

本仓库没有手写 `oxc`。旧的 `esbuild: { jsxInject }` 对不上现在这条链。

## 高级

### 独立配置长什么样

脱离 Vite、单独打一个库时，字段仍是 Rollup 那几个。

```js
export default {
  input: 'src/index.ts',
  output: { file: 'dist/index.js', format: 'esm' },
  external: ['react'],
  plugins: [],
};
```

```bash
rolldown -c rolldown.config.js
```

本仓库应用不走这条命令，也没有要求你新增这个文件。打库仍可以用 Rollup 或 tsup。

### 开发服务器替代不了

Rolldown 不负责本仓库这些事：`index.html` 入口、HMR、`server.port`、`server.proxy`、`base`、`import.meta.env`、`define`。

```ts
server: { port: 9000, proxy: { '/blog': 'http://127.0.0.1:9002' } }
```

这些留在 Vite。`configureServer` 也是 Vite 插件的钩子，写进 `rolldownOptions` 不会挂上端口。主应用的代理还有 `bypass` 和 `ws`，那是 Vite 的 `server.proxy`。

### 还没当成默认的能力

原文把更灵活的 chunk、模块级持久缓存、Module Federation、full bundle mode 标成还没默认开启。

```ts
build: {
  rolldownOptions: {
    output: { manualChunks: appManualChunks },
  },
}
```

本仓库已经在用的是文件名模板和 `manualChunks`。不要在配置里编一个实验开关的名字去打开联邦或 full bundle mode。等 Vite 文档把它们写成稳定字段再加。

### 依赖 Rollup 内部的插件

公开钩子还能接。碰了 Rollup 私有对象的插件会在 8 上失败。

```bash
vite --debug
```

先看是哪个插件在 `resolveId` 或 `transform` 里抛错。本仓库正在用的是 `@vitejs/plugin-react` 和子应用的 `vite-plugin-qiankun`，保持现有注册方式。

## 看完你应该能

- 说明 Vite 8 的生产打包和依赖预构建是 Rolldown，转换是 Oxc。
- 在 `vite.config.ts` 里写出 `build.rolldownOptions`，而不是新代码继续用 `rollupOptions`。
- 指出本仓库的 `manualChunks` 是 `appManualChunks`，并读得懂三个文件名模板。
- 清掉 `node_modules/.vite` 里过期的预构建缓存。
- 说出独立 CLI 与 Vite 字段哪些同名，以及开发服务器、代理、`base`、HMR 仍留在 Vite。
- 知道联邦和 full bundle mode 还不是本仓库要打开的默认项，也不要编造它们的配置键。
