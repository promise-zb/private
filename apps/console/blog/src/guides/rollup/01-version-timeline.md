# 1. Rollup 版本时间线

Rollup 是打 ESM 库的打包器。Vite 5 起到 7，生产打包绑的是 Rollup 4。Vite 8 不再默认调用它，改走兼容这套 API 的 Rolldown。读配置先对版本。

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 0.x | 2015 起 | Rich Harris（后来 Svelte） |
| **1.0** | 2018 | 稳定插件钩子 |
| **2.0** | 2020 | 破坏性：更严格的 treeshake、部分钩子调整 |
| **3.0** | 2022 | 打包器本体与 CLI 现代化 |
| **4.0** | 2023-10 | Node 18+、默认更好的 ESM、部分官方插件合并进核心 |

表里的版本和时间保持原样。本仓库根依赖是 `vite: ^8.0.1`，应用配置写 `build.rolldownOptions`。这张表用来读还在发 npm 的库，以及 Vite 7 以前的 `build.rollupOptions`。

## 入门

### 先看 4.0

新的库配置按 **4.0 / 2023-10** 写：Node 18 以上，ESM 是默认方向。

```bash
node -v
```

版本号大于等于 18，才能跑 Rollup 4，也才能跑绑了 Rollup 4 的 Vite 5。低于 18 时先升级 Node，而不是改 `treeshake`。

### 0.x 和 1.0

0.x 是起源。1.0 才把插件钩子稳定下来。

```js
function demo() {
  return { name: 'demo', transform(code) { return code; } };
}
```

你写插件或读 Vite 插件时，钩子模型从 1.0 这条线延续到现在。Vite 8 的插件仍用这些名字。

### 一条 ESM 产物

4.x 下最常见的输出是一份 ESM。

```js
export default {
  input: 'src/index.ts',
  output: { file: 'dist/index.js', format: 'esm' },
};
```

Vite 5 到 7 的 `vite build` 内部就是在跑这一代 Rollup。本仓库是 Vite 8，不要再加这份文件来打页面。

### 在库项目里看版本

还维持 Rollup 的仓库里，先印出版本再改钩子。

```bash
npx rollup --version
```

这不是本仓库的脚本。本仓库用 `vite --version` 核对 8.x。

## 初级

### external 没有被 4.0 改掉

宿主依赖留在包外。升级版本也不要把 React 打进去。

```js
external: ['react', 'react-dom']
```

写在 `peerDependencies` 里的包，放进这个数组。本仓库应用把 React 打进 `react-vendor` 那个 chunk，那是站点的 `appManualChunks`，不是库的 `external`。

### 2.0 收紧了 treeshake

2.0 的破坏性是更严格的 tree shaking，以及部分钩子调整。

```js
export default {
  treeshake: { moduleSideEffects: true },
};
```

插件行为怪时，先看 `rollup` 版本是不是 4，再查 2.0 那一行的说明。不要先关掉 tree shaking 当永久开关。确认完删掉这行。

### 3.0 是 CLI 和本体的现代化

**3.0 / 2022** 把打包器本体和命令行整理过一轮。配置字段仍是 `input`、`output`、`external`、`plugins`。

```bash
npx rollup -c rollup.config.mjs
```

读 2022 年前后的文章时，命令行差异看这一行，钩子是否更严看 2.0，Node 要求看 4.0。

### 双格式是库的常见输出

应用不需要同时出 CJS。库在 4.x 上经常要两份。

```js
export default {
  external: ['react', 'react-dom'],
  output: [
    { file: 'dist/index.js', format: 'esm' },
    { file: 'dist/index.cjs', format: 'cjs' },
  ],
};
```

`package.json` 的 `module` 指向 js，`main` 指向 cjs。本仓库应用的产物是带 hash 的浏览器包，文件名模板在 `rolldownOptions.output`。

**最常见的错：** 用 Rollup 2 的文章改 Rollup 4 的钩子。先看版本是不是 4，再查 2.0 的破坏性说明。

## 中级

### 你还能在哪些地方见到它

维护一个还在用 Rollup 的组件库时，把表和现场对上。

- `rollup.config.mjs`：很多组件库用它打 `dist/index.js`，再配声明文件。
- tsup 内部：JS 转译用 esbuild，`.d.ts` 常用 rollup-plugin-dts。所以你没写 Rollup 配置，声明文件阶段仍可能经过它。
- 官方插件：`@rollup/plugin-node-resolve`、`commonjs`、`terser`、`replace`。

4.0 把一部分官方插件合并进了核心。升级后如果某个包提示已内置，就不要重复注册。

### Vite 5 到 7

Vite **5** 起生产打包绑 Rollup 4。配置透传的键是 `build.rollupOptions`。

```ts
build: {
  rollupOptions: {
    output: { chunkFileNames: 'js/[name]-[hash].js' },
  },
}
```

这是旧项目的键。本仓库 Vite 8 写成 `build.rolldownOptions`，各应用都已经是新键。

### Vite 8 不再默认调 Rollup

Rolldown 尽量兼容这些插件的 `resolveId`、`load`、`transform`。

```bash
vite --version
```

打印 8.x 时，生产引擎是 Rolldown，转换是 Oxc。不要为了表里的 4.0 把应用改回 Rollup。

### 什么时候按表改

库还在发 npm，或者你在读 Vite 7 的 `build.rollupOptions` 时，按 Rollup 4 改。

```js
plugins: [resolve(), commonjs()]
```

本仓库 `apps/console/*/vite.config.ts` 别动。依赖已经全是 ESM、打包也不报错时，不要额外登记一长串插件。

### Node 和 Vite 5 是同一条线

Rollup 4 和 Vite 5 都要求 Node 18+。

```bash
node -v
```

本仓库跑 Vite 8 时同样要满足这条。时间线不要和 webpack 的表混用：webpack 5 是 2020-10，Rollup 4 是 2023-10。

## 高级

### 插件合并进核心之后

4.0 若提示某个官方插件已内置，配置里删掉重复的那一次 `plugins` 登记。

```js
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';

export default { plugins: [resolve(), commonjs()] };
```

`node-resolve` 和 `commonjs` 在库项目里仍然常写。提示「已内置」的那个才去掉。两个都留着时，同一钩子会跑两遍。

### treeshake 的几个开关

`moduleSideEffects` 管「导入这个模块会不会产生副作用」。`propertyReadSideEffects` 管读属性算不算副作用。

```js
treeshake: {
  moduleSideEffects: true,
  propertyReadSideEffects: false,
}
```

样式被摇掉时，先改 `package.json` 的 `sideEffects`，让 CSS 保留。上面的对象只用于一次排查，不要留在生产配置里。

### 钩子从 1.0 稳定到现在

手写插件仍按这些名字：`resolveId`、`load`、`transform`。

```js
export default function mark() {
  return {
    name: 'mark',
    resolveId(source) {
      return null;
    },
    load(id) {
      return null;
    },
    transform(code, id) {
      return null;
    },
  };
}
```

Vite 8 上社区插件失败，多半是碰了 Rollup 的 JS 内部对象，而不是这些公开钩子被删了。返回 `null` 把模块交给下一个插件。

### manualChunks 在 2 以后可以是函数

Rollup 2 起，`output.manualChunks` 可以按模块 id 返回块名。

```js
output: {
  dir: 'dist',
  format: 'esm',
  manualChunks(id) {
    if (id.includes('node_modules')) return 'vendor';
  },
}
```

本仓库的 `packages/vite-build-utils/manual_chunks.mjs` 导出的就是函数：React 相关返回 `react-vendor`，其它依赖返回 `vendor`。它挂在 Vite 8 的 `rolldownOptions.output.manualChunks` 上，不挂在一份 `rollup.config.mjs` 上。

### 打本仓库的页面不要回到 4.0

应用的文件名、`target`、`outDir` 已经在 Vite 配置里。

```ts
build: {
  outDir: '../../../dist/blog',
  target: 'es2015',
  rolldownOptions: { output: { manualChunks: appManualChunks } },
}
```

库若仍要 Rollup 4，单独放在那个库的目录。不要把 `rollup.config.mjs` 加进 `apps/console/*`。tsup 生成 `.d.ts` 时用到的 rollup-plugin-dts 也只出现在发 npm 的库里，本仓库没有这条流程。

## 看完你应该能

- 把库项目对上 Rollup **4.0 / 2023-10**，并确认 Node 是 18+。
- 说明 Vite 5 到 7 的生产打包是 Rollup 4，Vite 8 已换成 Rolldown。
- 认出 `rollup.config.mjs` 和 tsup 生成 `.d.ts` 时用到的 Rollup 插件。
- 写出 ESM 和 CJS 两个 `output`，而不是用这份配置去打本仓库的应用。
- 知道 treeshake 变严是 2.0 的事，临时开关用完要拿掉。
- 把 `manualChunks` 函数对上本仓库的 `appManualChunks`。
