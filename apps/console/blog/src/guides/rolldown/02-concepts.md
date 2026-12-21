# 2. 概念、配置、和 Vite 8

Rolldown 是 Rust 写的 Rollup 后继：插件钩子对齐 Rollup，速度接近 esbuild。在本仓库里，你通过 Vite 8 用到它。生产打包和 `node_modules` 的预构建都是这条链。转换是 Oxc，不是再默认走 esbuild。

根依赖 `vite: ^8.0.1`。没有单独的 rolldown 脚本。改配置只改 `apps/console/*/vite.config.ts` 的 `build.rolldownOptions`，以及已经接好的 `appManualChunks`。

## 入门

### 日常不必执行 rolldown

做 Vite 应用时用它，打开 `vite.config.ts`，只写打包器那一段。

```ts
export default {
  build: {
    rolldownOptions: {
      output: {
        manualChunks: appManualChunks,
      },
    },
  },
};
```

`vite build` 之后，React 进 `react-vendor`，其余依赖进 `vendor`。这是本仓库函数的结果，不是再手写一个对象。

### 对着 dist 核对

产物在 `build.outDir`。本仓库是 `../../../dist/<应用名>`。

```text
dist/blog/jse/index-....js
dist/blog/js/react-vendor-....js
dist/blog/js/vendor-....js
```

入口在 `jse/`，异步块和拆出来的块在 `js/`。hash 来自内容。只改业务组件时，vendor 文件名可以不变。

### 开发期不要去 dist 找

`vite` 仍按模块把源码交给浏览器。Rolldown 在开发期只做依赖预构建。

```bash
vite
```

结果在 `node_modules/.vite`。没换依赖就会复用。升级了 `react` 却还看到旧接口，清这个目录，不要先改 `manualChunks`。

### 页面用动态 import 自己拆

`manualChunks` 写依赖的归属，不写每个页面的路径。

```ts
const Page = () => import('./pages/list');
```

把所有页面都写进 `manualChunks`，缓存会碎。`appManualChunks` 对不含 `node_modules` 的 id 直接返回，页面块留给动态导入。

### 和旧配置的分界

看到旧配置里的 `rollupOptions`，先确认 Vite 是不是 8。

```bash
vite --version
```

8.x 用 `rolldownOptions`。Vite 2 到 7 的预构建是 esbuild，生产是 Rollup。

## 初级

### 依赖拆块的对象写法

对象的键是块名，值是包名数组。这是教学形状。

```ts
output: {
  manualChunks: { 'react-vendor': ['react', 'react-dom'] },
}
```

本仓库用函数，不用这个对象。两套一起写时，后写的会盖掉 `appManualChunks`。

### 本仓库的函数

`packages/vite-build-utils/manual_chunks.mjs` 按 id 归类。

```js
export function appManualChunks(id) {
  if (!id.includes('node_modules')) return;
  if (/\/node_modules\/react-dom\//.test(id)) return 'react-vendor';
  if (/\/node_modules\/react\//.test(id)) return 'react-vendor';
  if (/\/node_modules\/scheduler\//.test(id)) return 'react-vendor';
  return 'vendor';
}
```

真实文件里 `react`、`react-dom`、`scheduler` 写在同一个判断里。其余依赖返回 `vendor`。文件里还有几段注释掉的分组（路由、qiankun、antd），现在没有生效。

### 产物文件名

chunk 落在 `js/` 下，文件名带 hash。

```ts
output: {
  chunkFileNames: 'js/[name]-[hash].js',
}
```

入口文件用 `entryFileNames`，静态资源用 `assetFileNames`。本仓库三行都写了。没有需求就不要再改模板。

### 预构建过期

升级依赖后页面还是旧模块时，丢掉缓存再启动。

```bash
vite --force
```

这是 Vite 的参数，会忽略 `node_modules/.vite`。业务源码的 HMR 不需要它。

### login 的 include

某个依赖要提前打进预构建时，写 `optimizeDeps.include`。

```ts
optimizeDeps: {
  include: ['react', 'react-dom', 'react-router-dom', 'antd'],
}
```

只有 `apps/console/login/vite.config.ts` 有这段。其它应用预构建正常时不要复制。

**最常见的错：** 新代码仍写 `build.rollupOptions` 或 `optimizeDeps.esbuildOptions`。Vite 8 写 `build.rolldownOptions` 和 `optimizeDeps.rolldownOptions`。

### 插件先对钩子

多数 Rollup 插件的 `resolveId`、`load`、`transform` 还能用。

```ts
export default {
  plugins: [react()],
};
```

插件如果依赖 Rollup 的内部对象，会在 8 上失败。主应用的插件数组是 `@vitejs/plugin-react`。子应用开发期是 `vite-plugin-qiankun`，生产构建才把 `react()` 加回去。

## 中级

### 文件名和拆包写在一处

真正上线的应用，覆盖打包器选项，开发服务器仍写在 `server`。

```ts
import { defineConfig } from 'vite';
import { appManualChunks } from '@packages/vite-build-utils';

export default defineConfig({
  build: {
    outDir: '../../../dist/blog',
    target: 'es2015',
    rolldownOptions: {
      output: {
        manualChunks: appManualChunks,
        chunkFileNames: 'js/[name]-[hash].js',
        entryFileNames: 'jse/index-[name]-[hash].js',
        assetFileNames: '[ext]/[name]-[hash].[ext]',
      },
    },
  },
});
```

`outDir` 和 `target` 是 Vite 的 `build` 字段，不是 Rolldown 专有的。各应用的 `target` 都是 `es2015`。`chunkSizeWarningLimit` 只提高警告线，main、blog、agent 是 900，其余子应用是 1600。

### 和 Rollup、esbuild 的位置

同一张表用来读旧文章。

| | Rollup 4 | esbuild | Rolldown |
| --- | --- | --- | --- |
| 语言 | JS | Go | Rust |
| 插件生态 | 最成熟（库） | 自己一套 | 走 Rollup 模型 |
| Vite 里 | 7 及以前生产 | 7 及以前预构建+minify | **8 默认全程** |
| 拆 chunk | 强 | 弱一些 | 对齐 Rollup 并增强 |

「8 默认全程」指的是生产和依赖预构建，以及压缩落在这条链上。源码转换是 Oxc，开发服务器是 Vite。

### 相同的配置名字

这些键和 Rollup 相同，写在 Vite 里时套一层 `rolldownOptions`。

```ts
build: {
  rolldownOptions: {
    external: ['react'],
    output: { format: 'es', manualChunks: appManualChunks },
  },
}
```

应用站点不要写 `external: ['react']`，否则页面会缺 React。`external` 留给库。本仓库应用只在 `output` 里写了文件名和 `manualChunks`，没有写 `external`。独立配置里的 `format: 'esm'` 是库的输出格式；站点的格式由 Vite 按浏览器包来定。

### 什么时候改、什么时候留着

生产包太大、你要指定 React 单独成块时，改 `manual_chunks.mjs`。

```js
return 'vendor';
```

`apps/console/main/vite.config.ts` 已经通过 `appManualChunks` 拆过。再写一个 `manualChunks` 对象会盖掉工具函数。应用还小、网络里也没有一份特别大的 vendor 时，保持现在的函数。打库不要为了这份应用配置去跑 Rolldown。

### 预构建和压缩不要退回 esbuild

预构建没有报错时，不要写 `optimizeDeps.rolldownOptions`。

```ts
optimizeDeps: { include: ['react'] }
```

minify 在 Vite 8 也落在这条链上，不要再按 Vite 7 的习惯指定 esbuild 压缩。本仓库没有 `esbuild` 配置块。

### 开发服务器的字段不要塞进来

端口、代理、前缀、环境变量仍是 Vite 的。

```ts
export default {
  base: '/blog/',
  server: { port: 9002, host: true, cors: true },
  define: deployTagDefine(),
};
```

主应用 `base` 在开发是 `/`、生产是 `/main/`，`server.proxy` 来自 `microAppsDev`。子应用没有 `proxy`。这些写进 `rolldownOptions` 不会生效。

### 日志

打包或插件报错时，先看 Vite 打出来的插件名。

```bash
vite --debug
```

这是 Vite 的参数，不是新的 npm 脚本。确认是某个第三方插件碰了 Rollup 内部之后，再决定换插件。不要为了这条日志去改 `manualChunks`。

## 高级

### 独立 CLI 的配置

脱离 Vite、单独打一个库时，才用 CLI。字段大体抄 Rollup。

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

`external` 让 React 留在包外面。这不是本仓库应用的构建命令。仓库里的 `packages/*` 也没有这份文件，它们由 Vite 在 workspace 里解析源码。双格式、声明文件若要一条命令做完，看 tsup 那篇；本仓库同样没有 tsup。

### output 还可以是数组

库要同时出 ESM 和 CJS 时，`output` 用数组，和 Rollup 一样。

```js
output: [
  { file: 'dist/index.js', format: 'esm' },
  { file: 'dist/index.cjs', format: 'cjs' },
]
```

站点构建不要写成数组去模仿库。本仓库站点只有一个 `output` 对象，里面是文件名和 `manualChunks`。UMD 的 `name`、`globals` 也是库要进 `<script>` 时才写，应用配置里没有。

### 插件钩子

自己写打包插件时，按 Rollup 的顺序理解：`resolveId`，然后 `load`，然后 `transform`。

```js
function banner() {
  return {
    name: 'banner',
    resolveId() { return null; },
    load() { return null; },
    transform(code, id) {
      if (!id.endsWith('index.ts')) return null;
      return code;
    },
  };
}
```

返回 `null` 表示交给下一个插件。这段不是本仓库的文件。Vite 独有的开发服务器中间件仍然放在 Vite 插件的 `configureServer`，不要指望 Rolldown 配置去挂端口。

### 还不能当独立打包器替掉的部分

用人话讲，独立的 Rolldown 现在能按 Rollup 的 `input`、`output`、`external`、`plugins` 打出一个库。它还不能换掉本仓库这一整条应用链路：

```ts
export default defineConfig((config) => {
  return {
    base: '/main/',
    plugins: [react()],
    server: { port: 9000 },
  };
});
```

- 浏览器开发时的原生 ESM、HMR、报错浮层，是 Vite 开发服务器。
- `index.html` 作为入口、按 `base` 改写资源地址，是 Vite。
- `.env` 里的 `VITE_`、`loadEnv`、`define` 注入 `VITE_DEPLOY_TAG`，是 Vite。
- 主应用把 `/blog` 转到 9002，并在整页刷新时 `bypass` 回自己的 HTML，是 `server.proxy`。
- 子应用作为 qiankun 微应用，靠 `vite-plugin-qiankun` 的 `useDevMode`。
- `configureServer` 这种中间件钩子不在 Rolldown 的配置里。
- 依赖 Rollup 内部实现的插件不能假设已经能跑。
- 原文里的 Module Federation、full bundle mode、模块级持久缓存、更灵活的 chunk，还没有写成要在本仓库打开的默认项。不要编一个不存在的键去打开它们。

打库也可以仍用 Rollup 或 tsup。本仓库哪条都还没用在 `packages/*` 上。

### 和 webpack 的 splitChunks

webpack 的 `splitChunks` 在这里对应 `output.manualChunks`。

```js
splitChunks: { chunks: 'all' }
```

本仓库没有 webpack。已经用函数拆过 React 和 vendor 时，不要再引入一份 webpack 配置去「对齐概念」。

### sourcemap 仍是 Vite 的 build 字段

产物要带映射时，写在 `build.sourcemap`。

```ts
build: { sourcemap: true }
```

本仓库各应用配置都没写。打开后映射会进 `dist/<应用名>/`。排完关掉。这不是 `rolldownOptions` 里才能写的键。库的 Rollup 配置则把 `sourcemap: true` 放在 `output` 上。

### SSR 不归这个对象

`build.ssr` 指向 Node 入口，是 Vite 的构建模式。

```ts
build: { ssr: 'src/entry-server.ts' }
```

本仓库没有这个字段。不要把它塞进 `rolldownOptions`。服务器中间件若要嵌 Vite，用 `server.middlewareMode`，那也是 Vite 的开发服务器选项。现有应用使用 `server.port`。

## 看完你应该能

- 在 Vite 配置里说明 `manualChunks` 为什么必须继续用 `appManualChunks`。
- 用三个文件名模板对上 `dist/<应用名>/` 里的 `jse/`、`js/` 和按扩展名分的资源。
- 依赖更新后执行 `vite --force`，清掉 `node_modules/.vite`。
- 列出和 Rollup 相同的 `input`、`output`、`external`、`plugins`、`manualChunks`。
- 用人话说明开发服务器、HMR、`base`、代理、环境变量和 qiankun 仍是 Vite 的事。
- 独立 `rolldown -c` 只作为库的形状来认识，并且不为实验功能编造配置键。
