# 1. Rollup 版本时间线

Rollup 是打 ESM 库的打包器。Vite 5 起到 7，生产打包绑的是 Rollup 4。Vite 8 不再默认调用它，改走兼容这套 API 的 Rolldown。读配置先对版本。

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 0.x | 2015 起 | Rich Harris（后来 Svelte） |
| **1.0** | 2018 | 稳定插件钩子 |
| **2.0** | 2020 | 破坏性：更严格的 treeshake、部分钩子调整 |
| **3.0** | 2022 | 打包器本体与 CLI 现代化 |
| **4.0** | 2023-10 | Node 18+、默认更好的 ESM、部分官方插件合并进核心 |

## 入门

先看 **4.0 / 2023-10**。新的库配置按这一行：Node 18 以上，ESM 是默认方向。0.x 是起源，1.0 才把插件钩子稳定下来。你写插件或读 Vite 插件时，钩子模型从 1.0 这条线延续到现在。

```bash
node -v
```

版本号大于等于 18，才能跑 Rollup 4，也才能跑绑了 Rollup 4 的 Vite 5。低于 18 时先升级 Node，而不是改 `treeshake`。

## 初级

每天看库的打包脚本，用版本判断 treeshake 有多严格。

```js
export default {
  input: 'src/index.ts',
  output: { file: 'dist/index.js', format: 'esm' },
};
```

这是 4.x 下一条 ESM 产物。Vite 5 到 7 的 `vite build` 内部就是在跑这一代 Rollup。本仓库是 Vite 8，应用配置写 `build.rolldownOptions`，不要再加这份文件来打页面。

```js
external: ['react', 'react-dom']
```

宿主依赖留在包外。4.0 没有改掉这条，升级版本也不要把 React 打进去。

**最常见的错：** 用 Rollup 2 的文章改 Rollup 4 的钩子。2.0 收紧了 treeshake，并调整了部分钩子。插件行为怪时，先看 `rollup` 版本是不是 4，再查 2.0 那一行的破坏性说明，不要先关掉 tree shaking。

## 中级

维护一个还在用 Rollup 的组件库时，把表和你还能见到它的地方对上。

- `rollup.config.mjs`：很多组件库用它打 `dist/index.js`，再配声明文件。
- tsup 内部：JS 转译用 esbuild，`.d.ts` 常用 rollup-plugin-dts。所以你没写 Rollup 配置，声明文件阶段仍可能经过它。
- 官方插件：`@rollup/plugin-node-resolve`、`commonjs`、`terser`、`replace`。4.0 把一部分官方插件合并进了核心，升级后如果某个包提示已内置，就不要重复注册。

Vite **5** 起生产打包绑 Rollup 4。Vite **8** 不再默认调 Rollup。Rolldown 的卖点之一，就是尽量兼容这些插件的 `resolveId`、`load`、`transform`。

什么时候按表改项目：库还在发 npm，或者你在读 Vite 7 的 `build.rollupOptions`。什么时候别动：本仓库 `apps/*/vite.config.ts`。那是 Vite 8，生产引擎是 Rolldown。不要为了表里的 4.0 把应用改回 Rollup。

```js
export default {
  external: ['react', 'react-dom'],
  output: [
    { file: 'dist/index.js', format: 'esm' },
    { file: 'dist/index.cjs', format: 'cjs' },
  ],
};
```

双格式是库在 4.x 上最常见的输出。应用不需要同时出 CJS。

## 高级

2.0 的 treeshake 破坏性、以及「插件合并进核心」，只在升级旧库时要查。现在打 Vite 应用，用不上也没关系。

```js
export default {
  treeshake: { moduleSideEffects: true },
};
```

样式或初始化代码被摇掉时，用它临时确认是不是 2.0 以后更严格的默认。确认完删掉，让 4.0 的默认 ESM tree shaking 继续生效。不要把这行留在生产配置里当永久开关。

手写插件仍按 1.0 稳定下来的钩子：`resolveId`、`load`、`transform`。Vite 的 `enforce: 'pre'` 只是把同一个钩子排到更前面。

## 看完你应该能

- 把库项目对上 Rollup **4.0 / 2023-10**，并确认 Node 是 18+。
- 说明 Vite 5 到 7 的生产打包是 Rollup 4，Vite 8 已换成 Rolldown。
- 认出 `rollup.config.mjs` 和 tsup 生成 `.d.ts` 时用到的 Rollup 插件。
- 写出 ESM 和 CJS 两个 `output`，而不是用这份配置去打本仓库的应用。
- 知道 treeshake 变严是 2.0 的事，临时开关用完要拿掉。
