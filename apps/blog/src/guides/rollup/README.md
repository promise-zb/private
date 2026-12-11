# Rollup

**定位：** 以 ESM 库见长的打包器。输出干净，tree-shaking 好。应用侧历史上被 webpack 和 Vite 接走。Vite 2 到 7 的生产打包就是 Rollup。Vite 8 改用 Rolldown，API 刻意兼容 Rollup。

Rollup 用来打库。Vite 管应用的开发服务器。Webpack 是更早的应用打包器。Rolldown 是 Rust 写的 Rollup 后继。tsup 把双格式、声明文件这些步骤包成一条库打包命令，类型声明里仍常会用到 Rollup 插件。

官方：[rollupjs.org](https://rollupjs.org/)

| | 文档 |
| --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) |
| 2 | [概念、配置、插件](./02-concepts.md) |

## 入门

先读时间线。这一步只要会认 Rollup 4：Vite 5 到 7 的生产打包绑的是它；本仓库 Vite 8 已经不默认调用 Rollup。

```bash
npx rollup --version
```

在还维持 `rollup.config.mjs` 的库项目里看版本。4.x 就按 Node 18+ 和现在的插件写法读配置。

## 初级

再读概念篇前半。这一步只要会写 `input`、两个 `output`，以及 `external`，让 React 不要打进库。

```js
export default {
  input: 'src/index.ts',
  external: ['react', 'react-dom'],
};
```

打包从 `src/index.ts` 开始，React 留在包外面，由使用方安装。

```js
plugins: [resolve(), commonjs()]
```

`resolve` 找到依赖，`commonjs` 把 CJS 转成 ESM。

**最常见的错：** 漏了 `node-resolve`，一打包就找不到 `lodash`。

## 中级

概念篇里那份带 `node-resolve` 和 `commonjs` 的配置，是真正发库时要会的。应用仓库不用落地这份文件。什么时候别加插件：依赖都是 ESM，而且打包没有报找不到模块。

```js
plugins: [resolve(), commonjs()]
```

`resolve` 找到 `node_modules` 里的包，`commonjs` 把 CJS 转成 ESM，tree-shaking 才摇得动。什么时候用：这个库要同时发 ESM 和 CJS，而且依赖里有 CJS。什么时候别动：本仓库的应用用 Vite 8，不要再加一份 `rollup.config.mjs` 打页面。

## 高级

自定义插件、UMD 的 `globals`、动态 `import()` 拆块，都是库要进 script 标签或要多 chunk 时才写。只发 ESM 和 CJS 可以先不看。现在用不上也没关系。

```js
output: { format: 'umd', globals: { react: 'React' } }
```

UMD 把 `react` 这个包名对应到页面上的全局 `React`。ESM 库不用这行。

## 看完你应该能

- 说明 Rollup 用来打库，本仓库应用的生产打包已经是 Rolldown。
- 写一份 ESM + CJS 的 `rollup.config.mjs`，并把 React 放进 `external`。
- 加上 `node-resolve` 和 `commonjs`，解决找不到包或 CJS 变成空对象。
- 指出 Vite 插件上的 `resolveId` / `transform` 来自这套钩子。
- 知道 UMD 和手写插件可以以后再学。
