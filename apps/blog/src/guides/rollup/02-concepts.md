# 2. 概念、配置、插件

Rollup 按 ES 模块的静态结构把文件收成少数几个 chunk，并删掉没用到的 `export`。它不自带一套 CSS loader、开发服务器和 HMR。那些交给 Vite。本仓库应用是 Vite 8，生产打包已经是 Rolldown；你仍要懂 Rollup，是因为库、tsup 的声明文件、以及 Vite 插件钩子都沿这套模型。

## 入门

发一个 npm 包、要干净的 ESM 时用它。随便 `require` 图片和 HTML 的老应用，插件会堆很多，那种项目用 webpack 或 Vite。

最小配置写在 `rollup.config.mjs`：

```js
export default {
  input: 'src/index.ts',
  output: [
    { file: 'dist/index.js', format: 'esm', sourcemap: true },
    { file: 'dist/index.cjs', format: 'cjs' },
  ],
  external: ['react', 'react-dom'],
  plugins: [],
};
```

得到 `dist` 里的 ESM 和 CJS 各一份，并带 ESM 的 sourcemap。React 不在包里。

`format` 常用四个名字：`esm`、`cjs`、`iife`、`umd`。库用前两个。要直接放进 `<script>` 再用 `iife` 或 `umd`。

执行打包：

```bash
npx rollup -c rollup.config.mjs
```

终端结束后看 `dist/index.js` 和 `dist/index.cjs`。没有 `node_modules` 里的包被打进来时，说明 `external` 生效了。若这两个文件根本没生成，先看 `input` 路径，不要先加插件。

## 初级

每天会改的是格式、外部依赖、解析插件、以及「摇过头」时的临时开关。

**给 script 标签**

```js
output: { file: 'dist/index.iife.js', format: 'iife', name: 'MyLib' }
```

浏览器用一个全局变量 `MyLib` 调用。现代库只发 ESM 时不要加这份产物。

**不把 React 打进去**

```js
external: ['react', 'react-dom']
```

使用方自己安装 React。写在 `peerDependencies` 里的包，就放进 `external`。

**找到依赖并转成 ESM**

```js
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';

export default { plugins: [resolve(), commonjs()] };
```

`node-resolve` 解析 `lodash` 这类包的路径。`commonjs` 把 CJS 依赖转成 ESM，后面的 tree shaking 才有静态 `export` 可以摇。

**确认是不是摇没了**

```js
treeshake: { moduleSideEffects: true }
```

CSS 或「只导入就执行」的代码消失时，用它临时关掉按模块的副作用推断。确认是 `package.json` 的 `sideEffects` 标错之后，改标记，再删掉这行。

**最常见的错：** 漏了 `@rollup/plugin-node-resolve`。源码里 `import 'lodash'` 时，Rollup 不知道去 `node_modules` 找，直接报找不到模块。漏 `commonjs` 则是另一种现象：CJS 依赖打出来变成空对象，运行时没有函数。两条都要有；新手先撞上的是找不到包。

官方还常见 `@rollup/plugin-typescript`、`terser`、`replace`。TypeScript 只是转译的话也可以交给别的工具，但解析和 CJS 这两步不要省。

## 中级

真正要发出去的库，把双格式、外部依赖和两个插件放进一份 15 行以内的配置：

```js
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';

export default {
  input: 'src/index.ts',
  external: ['react', 'react-dom'],
  output: [
    { file: 'dist/index.js', format: 'esm', sourcemap: true },
    { file: 'dist/index.cjs', format: 'cjs' },
  ],
  plugins: [resolve(), commonjs()],
};
```

- `input`：库的唯一公开入口。多入口再改成对象，不要先拆。
- `external`：React 保持外部。漏了会把一整份 React 打进 `dist`，使用方页面上就有两份。
- `output` 两条：`esm` 给 `import`，`cjs` 给 `require`。文件名和 `package.json` 的 `module`、`main` 对上。
- `plugins` 顺序：先 resolve 找到文件，再 commonjs 转换。反了，CJS 包可能还没被认出来。

什么时候用：你在维护一个要同时发 ESM 和 CJS 的库，而且依赖里有 CJS。什么时候别动：本仓库的应用。它们用 Vite 8，`manualChunks` 写在 `build.rolldownOptions`，不要再加 `rollup.config.mjs` 打页面。依赖已经全是 ESM、打包也不报错时，不要额外登记一长串插件。`treeshake: { moduleSideEffects: true }` 只用于排查，不要留在这份生产配置里。

tsup 能生成同样的双格式时，小库可以不手写这份文件。你需要完整的 Rollup 插件、或很特别的输出，再回到这里。Vite 2 到 7 的 `build.rollupOptions` 就是在透传这份模型；Vite 8 透传到 Rolldown。

代码要拆成多个 chunk 时，把 `file` 换成 `output.dir`，源码里使用动态 `import()`。`manualChunks` 从 Rollup 2 起可以写成函数，放在 `output` 里。单文件库不要改成 `dir`。

## 高级

自定义插件和 UMD 全局名是后面才要的。只发 ESM/CJS、用官方插件就够的库，现在用不上也没关系。

钩子按这个顺序理解：`options`、`buildStart`，然后每个模块的 `resolveId`（`import` 该指向哪个路径）、`load`（读文件）、`transform`（改代码，例如 JSX），最后 `generateBundle`、`writeBundle`。同一个钩子按 `plugins` 数组的顺序执行。Vite 的 `enforce: 'pre'` 就是插到更前面。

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

这个插件只在入口文件前加一行注释。放进 `plugins` 数组才会跑。它不是本仓库的文件。

要打 UMD 时，外部依赖还要一个全局名：

```js
output: {
  format: 'umd',
  name: 'MyLib',
  globals: { react: 'React' },
}
```

页面上的 `React` 对应包名 `react`。没有 `<script>` 场景就不要加 `globals`。

## 看完你应该能

- 写一份输出 ESM 和 CJS 的 `rollup.config.mjs`。
- 把 React 放进 `external`，避免打进库里。
- 配上 `node-resolve` 和 `commonjs`，让依赖找得到、CJS 不是空对象。
- 用 `sideEffects` 和临时的 `moduleSideEffects` 判断样式为什么被删掉。
- 读到 `transform` 时知道它是插件钩子，而手写插件可以先不写。
