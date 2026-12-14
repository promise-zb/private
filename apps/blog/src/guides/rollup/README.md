# Rollup

**定位：** 以 ESM 库见长的打包器。输出干净，tree-shaking 好。应用侧历史上被 webpack 和 Vite 接走。Vite 2 到 7 的生产打包就是 Rollup。Vite 8 改用 Rolldown，API 刻意兼容 Rollup。

Rollup 用来打库。Vite 管应用的开发服务器。Webpack 是更早的应用打包器。Rolldown 是 Rust 写的 Rollup 后继。tsup 把双格式、声明文件这些步骤包成一条库打包命令，类型声明里仍常会用到 Rollup 插件。

官方：[rollupjs.org](https://rollupjs.org/)

| | 文档 |
| --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) |
| 2 | [概念、配置、插件](./02-concepts.md) |

本仓库的 `package.json` 没有把 `rollup` 列成依赖。应用生产打包走 Vite 8 的 Rolldown，字段是 `build.rolldownOptions`。下面的 `npx rollup` 和 `rollup.config.mjs` 是库项目的写法，不是本仓库已有的脚本。本仓库打应用用 `vite build`。

## 入门

### 先认 Rollup 4

先读时间线。Vite 5 到 7 的生产打包绑的是 Rollup 4。本仓库 Vite 8 已经不默认调用 Rollup。

```bash
npx rollup --version
```

在还维持 `rollup.config.mjs` 的库项目里看版本。4.x 就按 Node 18+ 和现在的插件写法读配置。

### 入口

打包从 `input` 指向的文件开始，顺着静态 `import` 收模块。

```js
export default { input: 'src/index.ts' };
```

库通常一个公开入口。多入口再写成对象。

### 两种格式

`output` 可以是数组，一次写出 ESM 和 CJS。

```js
output: [
  { file: 'dist/index.js', format: 'esm' },
  { file: 'dist/index.cjs', format: 'cjs' },
]
```

`esm` 给 `import`，`cjs` 给 `require`。应用站点不需要同时出这两份。

### 外部依赖

宿主自己安装的包留在库外面。

```js
external: ['react', 'react-dom']
```

漏了会把 React 打进 `dist`，使用方页面上就有两份。

## 初级

### 执行配置

再读概念篇。配置文件用 `-c` 指明。

```bash
npx rollup -c rollup.config.mjs
```

终端结束后看 `dist/index.js` 和 `dist/index.cjs`。文件没生成时先看 `input` 路径。

### 解析 node_modules

Rollup 默认不进 `node_modules`。要找 `lodash` 这类包，加上官方插件。

```js
plugins: [resolve(), commonjs()]
```

`resolve` 是 `@rollup/plugin-node-resolve`，`commonjs` 是 `@rollup/plugin-commonjs`。顺序是先找到文件，再把 CJS 转成 ESM。

### 源码映射

库的 ESM 产物可以带映射，方便使用方对上源码。

```js
output: { file: 'dist/index.js', format: 'esm', sourcemap: true }
```

映射文件和 JS 一起发布时，等于把源码结构也发出去。只在需要排错的预发布包里开。

### treeshake

没用到的 `export` 会被删掉。只导入就执行的代码被摇掉时，先查 `sideEffects`。

```js
treeshake: { moduleSideEffects: true }
```

这行用来临时确认是不是摇过头。确认完删掉，让默认的 tree shaking 继续生效。

**最常见的错：** 漏了 `@rollup/plugin-node-resolve`，一打包就找不到 `lodash`。漏了 `commonjs` 时，CJS 依赖会变成空对象。

## 中级

### 发库时的一份配置

概念篇里那份带 `node-resolve` 和 `commonjs` 的配置，是真正发库时要会的。

```js
export default {
  input: 'src/index.ts',
  external: ['react', 'react-dom'],
  plugins: [resolve(), commonjs()],
};
```

依赖都是 ESM，而且打包没有报找不到模块时，不要额外登记一长串插件。本仓库应用不要加这份 `rollup.config.mjs` 来打页面。

### 和 package.json 对上

`module` 指向 ESM，`main` 指向 CJS，`types` 指向声明文件。

```json
{
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts"
}
```

文件名对不上，打包成功也引用不到。声明文件不是 Rollup 核心的默认产物，要另加插件或 `tsc`。

### manualChunks 的概念

代码要拆成多个 chunk 时，把单个 `file` 换成 `output.dir`，源码里使用动态 `import()`。

```js
output: {
  dir: 'dist',
  format: 'esm',
  manualChunks: { vendor: ['react'] },
}
```

`manualChunks` 从 Rollup 2 起可以写成函数，放在 `output` 里。单文件库不要改成 `dir`。Vite 8 把同样的字段放在 `build.rolldownOptions.output`。本仓库用的是函数 `appManualChunks`。

### Vite 生产构建曾经就是它

Vite 2 到 7 的 `vite build` 把 `build.rollupOptions` 交给 Rollup。

```ts
build: { rolldownOptions: { output: { manualChunks: appManualChunks } } }
```

Vite 8 改走 Rolldown，新代码写 `rolldownOptions`。插件钩子 `resolveId`、`load`、`transform` 仍是这一套模型。

## 高级

### UMD 和全局名

要直接放进 `<script>` 时用 `umd` 或 `iife`，并给库一个全局变量名。

```js
output: {
  format: 'umd',
  name: 'MyLib',
  globals: { react: 'React' },
}
```

`globals` 把包名 `react` 对应到页面上的 `React`。只发 ESM 和 CJS 的库不要加这行。`external` 里有的依赖，UMD 都要有对应的全局名，否则浏览器里会找不到 `React`。

### 插件钩子顺序

每个模块先 `resolveId`，再 `load`，再 `transform`。全部模块收完后才 `generateBundle`、`writeBundle`。

```js
function banner() {
  return {
    name: 'banner',
    transform(code, id) {
      if (!id.endsWith('index.ts')) return null;
      return `/* lib */\n${code}`;
    },
  };
}
```

同一个钩子按 `plugins` 数组的顺序执行。返回 `null` 表示不处理。Vite 的 `enforce: 'pre'` 把同一个钩子排到更前面。这段不是本仓库的文件。

### 动态 import 拆块

`import()` 在 ESM 输出里会变成单独的 chunk，前提是 `output` 用 `dir` 而不是单个 `file`。

```js
output: { dir: 'dist', format: 'esm' }
```

```js
const part = import('./part.js');
```

`manualChunks` 函数接收模块 id，返回块名，用来把某几份依赖归到一起。返回 `undefined` 则留给 Rollup 自己分。本仓库的 `appManualChunks` 就是这种函数：非 `node_modules` 直接返回，React 返回 `react-vendor`，其余依赖返回 `vendor`。

### 监听模式

库在本地改入口时，可以让 Rollup 看着文件重打。

```bash
npx rollup -c rollup.config.mjs --watch
```

发布用一次不带 `--watch` 的构建。本仓库应用的热更新是 Vite 的 HMR，不是这条命令。

## 看完你应该能

- 说明 Rollup 用来打库，本仓库应用的生产打包已经是 Rolldown。
- 写一份 ESM + CJS 的 `rollup.config.mjs`，并把 React 放进 `external`。
- 加上 `@rollup/plugin-node-resolve` 和 `@rollup/plugin-commonjs`，解决找不到包或 CJS 变成空对象。
- 指出 `manualChunks` 和 Vite 插件上的 `resolveId` / `load` / `transform` 来自这套模型。
- 写出 UMD 的 `name` 和 `globals`，并知道本仓库站点配置没有 `rollup.config.mjs`。
