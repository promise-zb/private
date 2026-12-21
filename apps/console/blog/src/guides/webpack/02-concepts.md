# 2. 核心概念

webpack 把项目看成一张模块依赖图：从 `entry` 出发，顺着 `import` 和 `require` 把文件收进来，用 loader 把非 JS 变成 JS，用 plugin 插进构建过程，最后写出 `output`。本仓库新应用不用这张图，开发服务器是 Vite。读老项目时按下面几层对。

本仓库没有 `webpack.config.js`。示例是老项目的写法，命令 `npx webpack` 也不是本仓库脚本。本仓库的页面用 `vite` 和 `vite build`。

## 入门

### 它适合已经有配置的 SPA

老的应用打包器，适合已经有 webpack 配置的 SPA。新页面用 Vite。打 npm 库用 Rollup 或 tsup。

```js
module.exports = {
  entry: './src/index.js',
  output: { filename: 'bundle.js' },
};
```

从 `src/index.js` 递归收集依赖，得到一个 `bundle.js`。

### 一次构建顺着文件看完

读 `entry` 指向的文件，遇到非 JS 就交给匹配的 loader，遇到 `import()` 就记成异步 chunk，插件在收尾时生成 HTML。

```js
entry: './src/index.js'
```

1. 读 `src/index.js`。2. `import './app.css'` 用 `test` 配到 CSS 规则。3. 图片走 Asset Modules，模块导出 URL。4. `import()` 不塞进主包。5. `HtmlWebpackPlugin` 把文件名写进 HTML。6. `output.filename` 决定主文件叫什么。没有内容 hash 时，发版后浏览器可能一直用旧文件。

### 图上的点都是模块

`index.js` 引用 `App.js`，`App.js` 再引用 `Button.js`，webpack 都会跟进去。

```js
import App from './App.js';
```

CSS、图片默认不是 JS，要先经过 loader，才能变成图上的模块。plugin 在编译开始、生成资源、写盘这些时机插入。

### 开发时这条链也跑

开发时结果先放在内存里，由 `webpack-dev-server` 提供。

```bash
npx webpack serve
```

改一行也要等一轮打包。Vite 的开发服务器不走整包，本仓库因此用 Vite。读老配置时，先指出 entry、一条 rule、一个 plugin，再谈体积。

### 和旁边几个工具

读配置时用这张表判断该打开哪个文件。

| 工具 | 典型场景 |
| --- | --- |
| webpack | SPA 应用、复杂 loader、联邦模块 |
| Rollup | 库（ESM 输出干净） |
| esbuild / Rolldown | 极快；Vite 开发、生产分别用过它们 |
| Vite | 开发不打包源码，生产再打包（8 起用 Rolldown） |

本仓库落在最后一行。你打开的如果是 `vite.config.ts`，就不要再找 `webpack.config.js`。

## 初级

### mode

`mode` 是 4 起的总开关。

```js
mode: 'production'
```

`production` 会压缩，并设置 `NODE_ENV`。本地看未压缩代码时写成 `development`。两份都要时，用命令行 `--mode` 覆盖文件里的值。

### 多页入口

两个入口各打一份，页面之间不共用同一个 `bundle.js`。

```js
entry: { main: './a.js', admin: './b.js' }
```

`output.filename` 里用 `[name]`，就会得到 `main` 和 `admin` 两份。本仓库每个应用是自己的 Vite 配置和自己的 `index.html`，不是 webpack 的多 entry。

### output 的目录必须是绝对路径

`path` 是磁盘上的输出目录，`filename` 是主文件模板。

```js
const path = require('path');

output: {
  path: path.resolve(__dirname, 'dist'),
  filename: 'js/[name].[contenthash:8].js',
}
```

`path` 用相对路径时，webpack 会拒绝或打到意外的位置。本仓库 Vite 的 `build.outDir` 可以写相对路径，例如 `../../../dist/blog`，那是 Vite 的字段。

### CSS loader 从右往左

`use` 从右往左：先解析，再注入。

```js
{ test: /\.css$/, use: ['style-loader', 'css-loader'] }
```

`css-loader` 解析 `@import` 和 `url()`，`style-loader` 把样式插进页面。写成 `['css-loader', 'style-loader']` 时，样式还没解析就被拿去注入。

### 生产把 CSS 抽成文件

生产环境用抽离插件代替 `style-loader`，样式成为单独的 css 文件。

```js
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

{
  test: /\.css$/,
  use: [MiniCssExtractPlugin.loader, 'css-loader'],
}
```

插件本身还要放进 `plugins`。已经抽成文件的项目，不要改回 `style-loader`，否则样式会重新塞进 JS。Vite 生产构建默认会抽出 CSS，本仓库靠这个默认行为，配置里没有 `css` 字段。

### 图片走 Asset Modules

webpack 5 用 `type` 代替 `file-loader` 和 `url-loader`。

```js
{ test: /\.png$/, type: 'asset/resource' }
```

匹配到的 png 会变成单独文件，模块导出 URL。小图想内联时用 `type: 'asset'`，并设 `parser.dataUrlCondition.maxSize`。

### TypeScript 也是一条 rule

TypeScript 用 `ts-loader` 或 `babel-loader`，放在 `module.rules` 里。

```js
{ test: /\.tsx?$/, use: 'ts-loader', exclude: /node_modules/ }
```

不要和 CSS 那条 `test` 混成一个正则。`exclude` 避开 `node_modules`，否则每次全量转译依赖。Vite 8 转 TS 和 JSX 走 Oxc，不写这条 rule。

### 副作用标记

只 `import { used }` 时，同文件里没用到的 ESM `export` 可以被 tree shaking 删掉。

```js
export function used() {
  return 1;
}
```

CommonJS 的 `require` 很难摇。包的 `package.json` 里 `sideEffects: false` 表示「导入即执行」的副作用可以忽略。CSS 文件不要误标成无副作用。

**最常见的错：** loader 顺序写反。数组右边那个先执行。样式不出现时，先交换 `use` 里的两项，再看有没有抽 CSS 插件和 `style-loader` 叠在一起。

## 中级

### 一份还能看懂的老 SPA

把入口、长缓存文件名、生产模式和一条 CSS 规则放在一起。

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

`mode: 'production'` 已经会做压缩。没有测量数据时，不要再叠一层重复的压缩插件。

### rules 只写要转的类型

JS 若还要转语法，再加一条 `babel-loader`。

```js
rules: [
  { test: /\.jsx?$/, use: 'babel-loader', exclude: /node_modules/ },
  { test: /\.css$/, use: ['style-loader', 'css-loader'] },
]
```

两条 `test` 各管一类文件。把 CSS 的 loader 写进 JS 那条，两种文件都会走错的转换。

### resolve.alias

导入路径太长，或两份 React 要收成一份时，写别名。

```js
resolve: {
  alias: {
    '@': path.resolve(__dirname, 'src'),
    react: path.resolve(__dirname, 'node_modules/react'),
  },
  extensions: ['.js', '.jsx', '.json'],
}
```

`extensions` 让 `import './App'` 能补上后缀。本仓库 Vite 的别名是 `@` 和 `@style-config`，login 另外用 `resolve.dedupe` 收束 `react` 和 `react-dom`。

### devServer

文件在内存里提供，接口转发写 `devServer.proxy`。

```js
devServer: {
  port: 8080,
  hot: true,
  historyApiFallback: true,
  proxy: { '/api': 'http://127.0.0.1:3000' },
}
```

`hot: true` 打开热更新。`historyApiFallback` 让前端路由的刷新回到 `index.html`。本仓库主应用用代理的 `bypass` 做类似的事：HTML 导航返回主应用的 `/index.html`。

### HMR 的业务侧

热更新走到模块时，可以接受某个依赖的替换。

```js
if (module.hot) {
  module.hot.accept('./App.js', () => {
    render();
  });
}
```

React 的热更新要另加 Fast Refresh 插件，单靠 `module.hot` 不够保住组件状态。Vite 主应用的 `@vitejs/plugin-react` 负责这件事。子应用开发期注册的是 `vite-plugin-qiankun` 的 `useDevMode: true`。

### HtmlWebpackPlugin

插件读打包结果，生成 HTML，并把脚本和样式标签写进去。

```js
const HtmlWebpackPlugin = require('html-webpack-plugin');

plugins: [
  new HtmlWebpackPlugin({ template: './public/index.html' }),
]
```

多入口时可以写多个实例，用 `chunks` 指定这一页要哪些入口。Vite 直接把项目根的 `index.html` 当入口，不需要这个插件。本仓库每个应用都有自己的 `index.html`。

### DefinePlugin

构建期替换全局标识符。值必须是 JSON 字符串，否则会变成代码片段。

```js
const webpack = require('webpack');

plugins: [
  new webpack.DefinePlugin({
    'process.env.API': JSON.stringify('https://example.com'),
    __DEV__: JSON.stringify(false),
  }),
]
```

替换结果会出现在浏览器能下载的包里。密钥不要放这里。Vite 的对应写法是 `define`。本仓库 `deployTagDefine()` 注入的是 `import.meta.env.VITE_DEPLOY_TAG`。页面里的接口地址用 `import.meta.env.VITE_API_SERVER_BASE`。

### 什么时候用这份配置

你在改已有的 webpack SPA，需要把入口、产物目录和 CSS 讲清楚时，用上面的 15 行形状。

```bash
npx webpack --mode production
```

本仓库的 Vite 应用不要把这段翻译进 `vite.config.ts` 再留着一份 webpack。生产环境若已经用 `mini-css-extract-plugin` 把 CSS 抽成文件，就保持抽离。

## 高级

### loader 和 plugin 的边界

loader 只转换某一种文件，输入是文件内容，输出是 JS 模块。插件监听整个编译。

```js
module.exports = function (source) {
  return source.replace('DEBUG', '');
};
```

这个函数就是一个 loader。它不知道 HTML 叫什么名字。生成 HTML、清目录、定义全局变量，都交给插件。

### 手写插件的 apply

`apply` 拿到 `compiler`，在钩子上 `tap`。

```js
class LogPlugin {
  apply(compiler) {
    compiler.hooks.done.tap('LogPlugin', (stats) => {
      console.log(stats.hasErrors() ? 'failed' : 'webpack done');
    });
  }
}
```

`compiler.hooks` 是整次编译的钩子，`compilation.hooks` 是这一轮模块图的钩子。打日志用 `done` 就够。要改每个模块的源码，用 loader，不要在 `done` 里回头改已经写出的文件。把它放进 `plugins: [new LogPlugin()]` 才会运行。这不是本仓库的文件。

### 常见钩子时机

`environment`、`beforeRun` 在编译开始前，`compilation` 能碰到模块图，`emit` 在写盘前，`done` 在结束时。

```js
compiler.hooks.emit.tap('LogPlugin', () => {
  console.log('about to emit');
});
```

清输出目录、改资源名，发生在 `emit` 前后。webpack 5.20 起的 `output.clean` 已经能清目录，不必再为了删除 `dist` 写一个插件。

### 两份 React

老项目里钩子报错或样式错乱，先看是不是打进了两份 React。

```js
resolve: {
  alias: {
    react: path.dirname(require.resolve('react/package.json')),
    'react-dom': path.dirname(require.resolve('react-dom/package.json')),
  },
}
```

没有联邦时，用 alias 指到同一份物理路径。本仓库只有 login 写了 Vite 的 `resolve.dedupe: ['react', 'react-dom']`。

### Module Federation

多个独立构建的应用要在运行时共享模块，才用联邦，而且要 webpack **≥5**。

```js
new ModuleFederationPlugin({
  name: 'admin',
  filename: 'remoteEntry.js',
  exposes: { './Widget': './src/Widget.js' },
  remotes: { shop: 'shop@http://localhost:8082/remoteEntry.js' },
  shared: { react: { singleton: true }, 'react-dom': { singleton: true } },
})
```

对方页面在运行时请求 `remoteEntry.js`，再按 `exposes` 的键去加载模块。`shared` 没做成单例时，远程组件和宿主会各持一份 React。本仓库子应用由 qiankun 加载入口 HTML，不加载 `remoteEntry.js`。主应用的注册表在 `apps/console/main/src/utils/qiankun.ts`，开发期端口表在 `microAppsDev`。

### 联邦和 alias 不要叠着解决同一个问题

只用打包进了两份 React、应用又不是远程模块时，alias 或 Vite 的 `dedupe` 就够。

```js
shared: { react: { singleton: true } }
```

为了消一份重复依赖就引入联邦，会多出一个必须部署的 `remoteEntry.js`。本仓库没有这个文件。

## 看完你应该能

- 从 `entry` 出发，说出依赖图怎么收到 `output`，以及开发时为什么仍要等一轮打包。
- 写一条从右到左的 CSS loader，并在生产换成 `mini-css-extract-plugin` 的 loader。
- 用 `asset/resource` 处理 png，用单独一条 rule 处理 TypeScript。
- 配上 `resolve.alias`、`devServer.proxy`、`HtmlWebpackPlugin`、`DefinePlugin`。
- 说明 loader 转换一种文件，插件的 `apply` 挂在 `compiler.hooks` 上。
- 认出联邦的 `exposes`、`remotes`、`shared`，并确认本仓库用 qiankun。
