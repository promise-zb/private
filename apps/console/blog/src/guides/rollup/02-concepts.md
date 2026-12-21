# 2. 概念、配置、插件

Rollup 按 ES 模块的静态结构把文件收成少数几个 chunk，并删掉没用到的 `export`。它不自带一套 CSS loader、开发服务器和 HMR。那些交给 Vite。本仓库应用是 Vite 8，生产打包已经是 Rolldown；你仍要懂 Rollup，是因为库、tsup 的声明文件、以及 Vite 插件钩子都沿这套模型。

本仓库 `package.json` 没有 `rollup` 依赖，也没有 `rollup.config.mjs`。下面的命令是库项目的写法，不是本仓库脚本。打页面用应用目录里的 `vite build`。

## 入门

### 什么时候用它

发一个 npm 包、要干净的 ESM 时用它。随便 `require` 图片和 HTML 的老应用，插件会堆很多，那种项目用 webpack 或 Vite。

```js
export default {
  input: 'src/index.ts',
  output: { file: 'dist/index.js', format: 'esm' },
};
```

最小配置写在 `rollup.config.mjs`。`input` 是公开入口。

### 双格式

一次构建写出 ESM 和 CJS。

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

得到 `dist` 里的两份产物。React 不在包里。ESM 那份带 sourcemap。

### format 的四个名字

库用 `esm` 和 `cjs`。要直接放进 `<script>` 再用 `iife` 或 `umd`。

```js
output: { file: 'dist/index.iife.js', format: 'iife', name: 'MyLib' }
```

`name` 是挂到全局的变量。现代库只发 ESM 时不要加这份产物。

### 执行

用 `-c` 读取配置文件。

```bash
npx rollup -c rollup.config.mjs
```

终端结束后看 `dist/index.js` 和 `dist/index.cjs`。没有 `node_modules` 里的包被打进来时，说明 `external` 生效了。若这两个文件根本没生成，先看 `input` 路径，不要先加插件。

### 它不做什么

Rollup 不管开发服务器、HTML 入口和 CSS 热更新。

```bash
vite
```

本仓库的页面走这行。端口、`base`、代理在 `vite.config.ts`。Rollup 配置解决的是「别人 import 你的包时，包里有什么」。

## 初级

### 不把 React 打进去

使用方自己安装 React。写在 `peerDependencies` 里的包，就放进 `external`。

```js
external: ['react', 'react-dom']
```

数组里写包名，不写路径。`external: ['react']` 也会挡住 `react/jsx-runtime` 需要你再写一条，或写成函数按前缀判断。

### external 写成函数

包名有子路径时，用函数按前缀排除。

```js
external: (id) => id === 'react' || id.startsWith('react/')
```

`react-dom` 同样处理。漏掉 `react/jsx-runtime` 时，JSX 运行时会被打进库。

### 找到依赖

`@rollup/plugin-node-resolve` 解析 `lodash` 这类包的路径。

```js
import resolve from '@rollup/plugin-node-resolve';

export default { plugins: [resolve()] };
```

没有它时，源码里 `import 'lodash'` 会报找不到模块。已经放进 `external` 的包不会被这个插件打进来。

### 把 CJS 转成 ESM

`@rollup/plugin-commonjs` 把 CJS 依赖转成 ESM，后面的 tree shaking 才有静态 `export` 可以摇。

```js
import commonjs from '@rollup/plugin-commonjs';

export default { plugins: [resolve(), commonjs()] };
```

漏了它时，CJS 依赖打出来变成空对象，运行时没有函数。顺序是先 `resolve` 再 `commonjs`。

### TypeScript

只做转译时，可以用 `@rollup/plugin-typescript`，也可以先用别的工具把 TS 转成 JS，再交给 Rollup。

```js
import typescript from '@rollup/plugin-typescript';

export default { plugins: [resolve(), commonjs(), typescript()] };
```

这个插件负责擦掉类型，不代替 `tsc --noEmit` 的全量检查。声明文件要另出。本仓库应用的 TS 转换是 Vite 8 的 Oxc。

### 确认是不是摇没了

CSS 或「只导入就执行」的代码消失时，用临时开关看是不是副作用推断。

```js
treeshake: { moduleSideEffects: true }
```

确认是 `package.json` 的 `sideEffects` 标错之后，改标记，再删掉这行。

### 替换常量

`@rollup/plugin-replace` 在构建期改写标识符。

```js
import replace from '@rollup/plugin-replace';

plugins: [replace({ preventAssignment: true, __VERSION__: JSON.stringify('1.0.0') })]
```

`preventAssignment: true` 避免把赋值语句里的名字也换掉。值会进产物，密钥不要放这里。Vite 里对应 `define`，本仓库用 `deployTagDefine()`。

**最常见的错：** 漏了 `@rollup/plugin-node-resolve`。漏 `commonjs` 则是另一种现象：CJS 依赖变成空对象。两条都要有；新手先撞上的是找不到包。

## 中级

### 真正要发出去的库

把双格式、外部依赖和两个插件放进一份配置。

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

`input` 先保持一个公开入口。`output` 两条对上 `package.json` 的 `module` 和 `main`。

### exports 字段

现代的 `package.json` 用 `exports` 同时声明 import、require 和类型。

```json
{
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    }
  }
}
```

`types` 条件放在 `import` 前面，编辑器才能稳定找到声明。Rollup 默认不生成这份 `.d.ts`。

### 多入口

库有第二个公开文件时，`input` 写成对象，`output` 改用 `dir`。

```js
export default {
  input: { index: 'src/index.ts', cli: 'src/cli.ts' },
  output: { dir: 'dist', format: 'esm' },
};
```

单个 `file` 装不下两个入口。`cli` 若要带 shebang，放在后面的 banner 插件里。

### 插件顺序

先 resolve 找到文件，再 commonjs 转换，再做 TypeScript 或替换。

```js
plugins: [resolve(), commonjs(), typescript()]
```

反了的话，CJS 包可能还没被认出来。同一个钩子按数组顺序执行。

### treeshake 与 sideEffects

包声明自己有没有副作用，Rollup 才敢删掉未使用的导入。

```json
{ "sideEffects": false }
```

CSS 或 polyfill 这种「导入就生效」的文件不要标成 `false`。可以写成数组，只保留那些文件：`{ "sideEffects": ["**/*.css"] }`。

### 拆 chunk

代码要拆成多个 chunk 时，把 `file` 换成 `output.dir`，源码里使用动态 `import()`。

```js
output: {
  dir: 'dist',
  format: 'esm',
  chunkFileNames: 'chunks/[name]-[hash].js',
}
```

单文件库不要改成 `dir`。`chunkFileNames` 是异步块的模板。Vite 8 本仓库写的是 `js/[name]-[hash].js`，入口另有 `entryFileNames`。

### manualChunks

`manualChunks` 从 Rollup 2 起可以写成函数，放在 `output` 里。

```js
output: {
  dir: 'dist',
  format: 'esm',
  manualChunks(id) {
    if (id.includes('node_modules/react')) return 'react-vendor';
    if (id.includes('node_modules')) return 'vendor';
  },
}
```

对象写法 `manualChunks: { vendor: ['react'] }` 按包名归类。函数写法按 id 归类。本仓库 `appManualChunks` 是函数，挂在 `build.rolldownOptions.output.manualChunks`。每个应用都引用它，不要在应用里再写一个对象盖掉。

### 和 Vite 的关系

Vite 2 到 7 的 `build.rollupOptions` 就是在透传这份模型。Vite 8 透传到 Rolldown。

```ts
build: {
  rolldownOptions: {
    output: {
      manualChunks: appManualChunks,
      chunkFileNames: 'js/[name]-[hash].js',
    },
  },
}
```

开发服务器、`server.proxy`、`base`、HMR 仍是 Vite 的字段，不写进 Rollup 配置。本仓库主应用端口 9000，`base` 在开发是 `/`、生产是 `/main/`。

### 什么时候别加这份文件

依赖已经全是 ESM、打包也不报错时，不要额外登记一长串插件。

```bash
vite build
```

本仓库的应用用这行。tsup 能生成同样的双格式时，小库可以不手写 Rollup。你需要完整的 Rollup 插件、或很特别的输出，再回到 `rollup.config.mjs`。

### 压缩

生产库要用压缩时，加上 `@rollup/plugin-terser`。

```js
import terser from '@rollup/plugin-terser';

plugins: [resolve(), commonjs(), terser()]
```

放在插件数组的后面，让它压缩已经转换完的代码。调试库时拿掉，sourcemap 才好读。Vite 8 应用的压缩在 Rolldown 那条链上，本仓库没有单独加 terser。

## 高级

### 钩子按这个顺序理解

`options`、`buildStart`，然后每个模块的 `resolveId`、`load`、`transform`，最后 `generateBundle`、`writeBundle`。

```js
function banner() {
  return {
    name: 'banner',
    transform(code, id) {
      if (!id.endsWith('index.ts')) return null;
      return `/* lib */\n${code}`;
    },
    generateBundle() {},
    writeBundle() {},
  };
}
```

`transform` 改的是模块源码。`generateBundle` 能看到即将写出的 chunk。`writeBundle` 在文件落盘之后。返回 `null` 表示这一钩子不处理。这段不是本仓库的文件。

### resolveId 和 load

`resolveId` 把 import 的字符串收成 id。`load` 为这个 id 提供源码。

```js
{
  name: 'virtual',
  resolveId(source) {
    if (source === 'virtual:lib') return '\0virtual:lib';
    return null;
  },
  load(id) {
    if (id === '\0virtual:lib') return 'export const version = "1"';
    return null;
  },
}
```

真实文件返回 `null`，让后面的 `node-resolve` 去磁盘上找。Vite 的 `@` 别名在本仓库用 `resolve.alias` 完成，没有这份虚拟模块插件。

### UMD 的 globals

要打 UMD 时，外部依赖还要一个全局名。

```js
output: {
  file: 'dist/index.umd.js',
  format: 'umd',
  name: 'MyLib',
  globals: { react: 'React', 'react-dom': 'ReactDOM' },
}
```

页面上先有 `<script>` 提供的 `React`，再加载你的 UMD。`globals` 的键是 `external` 里的包名。没有 `<script>` 场景就不要加 `globals`。ESM 输出忽略 `name` 和 `globals`。

### preserveModules

希望输出仍保持源码目录、而不是合成少数 chunk 时，打开它。

```js
output: { dir: 'dist', format: 'esm', preserveModules: true }
```

这样使用方的打包器还能按文件做自己的 tree shaking。和 `manualChunks` 一起用会互相抢模块归属，库只选一种。本仓库应用要的是带 hash 的站点 chunk，没有开这个选项。

### onwarn

某些循环依赖或 `this` 重写的警告需要留下来看，某些可以按代码忽略。

```js
export default {
  onwarn(warning, warn) {
    if (warning.code === 'CIRCULAR_DEPENDENCY') return;
    warn(warning);
  },
};
```

直接空的 `onwarn` 会把所有警告吞掉，包括真正找不到的模块。只忽略你核对过的 `warning.code`。

### watch

本地改库时加上监听。发布前再跑一次不带监听的构建。

```bash
npx rollup -c rollup.config.mjs --watch
```

```js
watch: { include: 'src/**', clearScreen: false }
```

`clearScreen: false` 让终端留下上一次的报错。本仓库改页面时用 Vite 的 HMR，保存 `src` 里的文件即可，不必跑这条。

### 声明文件

Rollup 核心打的是 JS。`.d.ts` 常用 `rollup-plugin-dts` 把 TypeScript 发出的声明搓成一份。

```js
import dts from 'rollup-plugin-dts';

export default {
  input: 'src/index.ts',
  plugins: [dts()],
  output: { file: 'dist/index.d.ts', format: 'esm' },
};
```

tsup 的 `dts: true` 内部多半就是这个插件。复杂的 re-export 合并失败时，改走 `tsc --emitDeclarationOnly`。本仓库的 workspace 包由 Vite 直接解析源码，没有这一步。

### 和本仓库应用的边界

站点配置里已经有的打包字段，留在 Vite 里。

```ts
build: {
  outDir: '../../../dist/main',
  target: 'es2015',
  rolldownOptions: {
    output: {
      entryFileNames: 'jse/index-[name]-[hash].js',
      chunkFileNames: 'js/[name]-[hash].js',
      assetFileNames: '[ext]/[name]-[hash].[ext]',
      manualChunks: appManualChunks,
    },
  },
}
```

`external`、双格式、`rollup-plugin-dts` 属于要发 npm 的库。各应用都没有这些。插件钩子若要挂开发服务器中间件，用 Vite 的 `configureServer`，Rollup 的 `transform` 碰不到端口。

## 看完你应该能

- 写一份输出 ESM 和 CJS 的 `rollup.config.mjs`，并对上 `package.json` 的 `exports`。
- 把 React 放进 `external`，必要时用函数排除 `react/` 子路径。
- 配上 `node-resolve` 和 `commonjs`，让依赖找得到、CJS 不是空对象。
- 用 `sideEffects` 和临时的 `moduleSideEffects` 判断样式为什么被删掉。
- 用 `output.dir`、动态 `import()` 和 `manualChunks` 函数拆块，并指到本仓库的 `appManualChunks`。
- 按 `resolveId`、`load`、`transform`、`generateBundle` 的顺序读一个插件，并写出 UMD 的 `globals`。
