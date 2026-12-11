# 2. 核心概念

webpack 把项目看成一张模块依赖图：从 `entry` 出发，顺着 `import` 和 `require` 把文件收进来，用 loader 把非 JS 变成 JS，用 plugin 插进构建过程，最后写出 `output`。本仓库新应用不用这张图，开发服务器是 Vite。读老项目时按下面四层对。

## 入门

它是老的应用打包器，适合已经有 webpack 配置的 SPA。新页面用 Vite。打 npm 库用 Rollup 或 tsup。

最小配置：

```js
module.exports = {
  entry: './src/index.js',
  output: { filename: 'bundle.js' },
};
```

从 `src/index.js` 递归收集依赖，得到一个 `bundle.js`。

一次构建可以顺着文件看完：

1. 读 `entry` 指向的 `src/index.js`。
2. 遇到 `import './app.css'`，用 `test` 配到 CSS 规则，loader 把它变成 JS 模块。
3. 遇到图片，webpack 5 走 Asset Modules，发出文件，模块导出 URL。
4. 遇到 `import()`，记成异步 chunk，不塞进主包。
5. 插件在收尾时生成 HTML，并把这些文件名写进去。`HtmlWebpackPlugin` 做的就是这件事。
6. `output.filename` 决定主文件叫什么。没有内容 hash 时，发版后浏览器可能一直用旧文件。

开发时这条链也跑，结果先放在内存里，由 `webpack-dev-server` 提供，所以改一行也要等一轮打包。Vite 的开发服务器不走整包，本仓库因此用 Vite。读老配置时，先指出 entry、一条 rule、一个 plugin，再谈体积。

图上的每个点是一个模块。`index.js` 引用 `App.js`，`App.js` 再引用 `Button.js`，webpack 都会跟进去。CSS、图片默认不是 JS，要先经过 loader，才能变成图上的模块。plugin 不负责「把 css 变 js」，它在编译开始、生成资源、写盘这些时机插入，例如 `HtmlWebpackPlugin` 生成 HTML，`DefinePlugin` 替换常量。

和旁边几个工具的差别，读配置时够用即可：

| 工具 | 典型场景 |
| --- | --- |
| webpack | SPA 应用、复杂 loader、联邦模块 |
| Rollup | 库（ESM 输出干净） |
| esbuild / Rolldown | 极快；Vite 开发、生产分别用过它们 |
| Vite | 开发不打包源码，生产再打包（8 起用 Rolldown） |

本仓库落在最后一行。你打开的如果是 `vite.config.ts`，就不要再找 `webpack.config.js`。

## 初级

每天在老项目里会碰到的是多入口、CSS loader、静态资源、副作用标记。

**多页入口**

```js
entry: { main: './a.js', admin: './b.js' }
```

两个入口各打一份，页面之间不共用同一个 `bundle.js`。

**CSS**

```js
{ test: /\.css$/, use: ['style-loader', 'css-loader'] }
```

`use` 从右往左：先 `css-loader` 解析 `@import` 和 `url()`，再 `style-loader` 把样式插进页面。

**图片**

```js
{ test: /\.png$/, type: 'asset/resource' }
```

webpack 5 用 Asset Modules 代替 `file-loader` 和 `url-loader`。匹配到的 png 会变成单独文件。

**副作用**

```js
export function used() {
  return 1;
}
```

只 `import { used }` 时，同文件里没用到的 ESM `export` 可以被 tree shaking 删掉。CommonJS 的 `require` 很难摇。包的 `package.json` 里 `sideEffects: false` 表示「导入即执行」的副作用可以忽略；CSS 文件不要误标成无副作用，否则样式会被摇掉。

**最常见的错：** loader 顺序写反。写成 `['css-loader', 'style-loader']` 时，样式还没解析就被拿去注入，页面上看不到 CSS。数组右边那个先执行。

TypeScript 用 `ts-loader` 或 `babel-loader`，同样放在 `module.rules` 里，不要和 CSS 那条 `test` 混成一个正则。

开发时看页面，用的是 `webpack-dev-server`：文件在内存里提供，HMR 走 `module.hot`。接口转发写 `devServer.proxy`。React 的热更新要另加 Fast Refresh 插件，单靠 `module.hot` 不够。

## 中级

一个还能看懂的老 SPA 配置，控制在 15 行里。它把入口、长缓存文件名、生产模式和一条 CSS 规则放在一起。

```js
const path = require('path');

module.exports = {
  mode: 'production',
  entry: './src/index.js',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'js/[name].[contenthash:8].js',
  },
  module: {
    rules: [{ test: /\.css$/, use: ['style-loader', 'css-loader'] }],
  },
};
```

- `mode: 'production'`：webpack 4 起的开关。会压缩，并设置 `NODE_ENV`。开发调试改成 `development`。
- `entry`：图的起点。多页就写成对象，不要再复制一份配置文件。
- `path`：输出目录，必须是绝对路径。
- `filename` 里的 `[contenthash:8]`：4 起用于长缓存，内容不变则名字不变。
- `rules`：只写确实要转的文件类型。JS 若还要转语法，再加一条 `babel-loader`，不要塞进 CSS 这条。

什么时候用：你在改已有的 webpack SPA，需要把入口、产物目录和 CSS 讲清楚。什么时候别动：本仓库的 Vite 应用。不要把这段翻译进 `vite.config.ts` 再留着一份 webpack。生产环境若已经用 `mini-css-extract-plugin` 把 CSS 抽成文件，就不要改回 `style-loader`，否则样式会重新塞进 JS。`sideEffects` 没有把 CSS 摇没之前，也不要改成 `treeshake` 相关的实验开关。

`mode: 'production'` 已经会做压缩。没有测量数据时，不要再叠一层重复的压缩插件。

## 高级

手写插件是后面才需要的。loader 只转换某一种文件；插件监听整个编译。现在读配置能看懂 `HtmlWebpackPlugin` 就够了，自己写插件用不上也没关系。

```js
class LogPlugin {
  apply(compiler) {
    compiler.hooks.done.tap('LogPlugin', () => {
      console.log('webpack done');
    });
  }
}
```

`apply` 拿到 `compiler`，在 `done` 时打一行日志。把它放进 `plugins: [new LogPlugin()]` 才会运行。这不是本仓库的文件。

另一件后面才碰的事是多份 React。老项目里出现两个 React 副本时，用 `resolve.alias` 指到同一份，或在 Module Federation 的 `shared` 里做成单例。联邦本身是 webpack 5 的能力，本仓库微前端用 qiankun，不写 `ModuleFederationPlugin`。

## 看完你应该能

- 从 `entry` 出发，说出依赖图怎么收到 `output`。
- 写一条从右到左的 CSS loader，并改正写反的顺序。
- 用 `asset/resource` 处理 png，不再新加 `file-loader`。
- 配一份带 `mode`、`contenthash` 的 15 行配置，并说明本仓库不落地这份文件。
- 分清 loader 和 plugin，知道手写插件可以先不学。
