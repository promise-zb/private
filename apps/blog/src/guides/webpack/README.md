# webpack

**定位：** 以应用为主的打包器，历史最久，配置最全，也最重。本仓库不用 webpack，应用开发用 Vite 8。学它是为了读老项目，看懂 loader、plugin，以及 Module Federation。

Webpack 是老的应用打包器。Rollup 打库。Rolldown 是 Rust 写的 Rollup 后继，Vite 8 用它做生产打包。tsup 是包在打包器上面的库打包命令。

官方：[webpack.js.org](https://webpack.js.org/)（文档默认 **5**）

| | 文档 |
| --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) |
| 2 | [核心概念](./02-concepts.md) |
| 3 | [配置与拆包](./03-config.md) |

## 入门

先读时间线。这一步只要会认文档默认的 webpack 5：持久缓存、Module Federation、不再内置 Node polyfill，都是 5 的事。本仓库没有 webpack 配置要改。

```bash
npx webpack --version
```

在老项目里打印版本。看到 5.x，就按 5 的文档读 `webpack.config.js`，不要用 4 的 CommonsChunk 示例。

## 初级

再读[核心概念](./02-concepts.md)。这一步只要会顺着 `entry` 把依赖图画出来，并分清 loader 转文件、plugin 挂在构建过程上。

```js
module.exports = {
  entry: './src/index.js',
  output: { filename: 'bundle.js' },
};
```

从 `src/index.js` 递归收集 `import` / `require`，打出一个 `bundle.js`。

```js
{ test: /\.css$/, use: ['style-loader', 'css-loader'] }
```

数组从右往左执行，先解析 CSS，再注入页面。

**最常见的错：** 把 loader 写成从左到右。样式不出现时，先交换这两项的位置。

## 中级

然后读[配置与拆包](./03-config.md)。这一步只要会看 `output.publicPath`、`splitChunks` 和 `contenthash`。老项目资源 404，先看 `publicPath`，不要先改业务代码。

```js
splitChunks: { chunks: 'all' }
```

把同步和异步模块都纳入拆包。webpack 4 起用它，用来代替更早的 CommonsChunk。什么时候用：老项目的包已经大到每次都让用户重下。什么时候别动：本仓库没有 webpack 配置，拆包在 Vite 的 `manualChunks`。

## 高级

Module Federation、手写 Plugin 类，留到你真的在维护微前端或公司脚手架时再看。本仓库微前端是 qiankun，不是联邦。现在用不上也没关系。

```js
cache: { type: 'filesystem' }
```

这是 webpack 5 的磁盘缓存，第二次构建会快一截。Vite 应用不用加这段。

## 看完你应该能

- 按上表读完三篇，并说明本仓库应用为什么不写 webpack 配置。
- 在老项目里指出 `entry`、`output`、一条 loader、一个 plugin。
- 把 CSS 的 loader 按从右到左的顺序放对。
- 用 `publicPath` 和 `contenthash` 解释线上 chunk 404 或缓存不更新。
- 认出 Module Federation 的 `remotes` / `exposes`，并知道本仓库走 qiankun。
