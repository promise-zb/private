# webpack

**定位：** 以应用为主的打包器，历史最久，配置最全，也最重。本仓库不用 webpack，应用开发用 Vite 8。学它是为了读老项目，看懂 loader、plugin，以及 Module Federation。

Webpack 是老的应用打包器。Rollup 打库。Rolldown 是 Rust 写的 Rollup 后继，Vite 8 用它做生产打包。tsup 是包在打包器上面的库打包命令。

官方：[webpack.js.org](https://webpack.js.org/)（文档默认 **5**）

| | 文档 |
| --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) |
| 2 | [核心概念](./02-concepts.md) |
| 3 | [配置与拆包](./03-config.md) |

本仓库根 `package.json` 和应用的 `package.json` 都没有 `webpack` 依赖，也没有 `webpack.config.js`。下面的 `npx webpack` 是在老项目里执行的命令，不是本仓库的脚本。本仓库启动页面用根上的 `pnpm dev`，或应用目录里已有的 `vite`。

## 入门

### 先认 webpack 5

先读时间线。文档默认的 webpack 5 带来持久缓存、Module Federation，并且不再内置 Node polyfill。

```bash
npx webpack --version
```

在老项目里打印版本。看到 5.x，就按 5 的文档读 `webpack.config.js`。本仓库没有这份配置要改。

### 入口和出口

从入口文件递归收集依赖，写出一个包。

```js
module.exports = {
  entry: './src/index.js',
  output: { filename: 'bundle.js' },
};
```

`entry` 是图的起点，`output.filename` 是主文件的名字。

### mode 从 4 开始有

`mode` 会打开一套默认优化，并设置 `process.env.NODE_ENV`。

```js
module.exports = { mode: 'production' };
```

开发调试写成 `development`。没有这行的配置，多半还停在 4 以前。

### 本仓库的对应物

老项目用 webpack 打页面的地方，本仓库用 Vite。

```bash
vite
```

开发服务器、端口和 `base` 都在 `apps/console/*/vite.config.ts`。读到 `webpack.config.js` 时，你是在仓库外面的老项目里。

## 初级

### loader 转文件

再读[核心概念](./02-concepts.md)。loader 把非 JS 变成模块，plugin 挂在构建过程上。

```js
{ test: /\.css$/, use: ['style-loader', 'css-loader'] }
```

数组从右往左执行，先 `css-loader` 解析 CSS，再 `style-loader` 注入页面。

### plugin 挂过程

插件在编译的某个时机插入，不负责「把 css 变 js」。

```js
const HtmlWebpackPlugin = require('html-webpack-plugin');

plugins: [new HtmlWebpackPlugin()]
```

`HtmlWebpackPlugin` 生成 HTML，并把打出来的脚本文件名写进去。

### 别名

`resolve.alias` 把导入路径指到固定文件。

```js
resolve: { alias: { '@': path.resolve(__dirname, 'src') } }
```

老项目里出现两份 React 时，也可以把 `react` 指到同一份物理路径。本仓库的别名写在 Vite 的 `resolve.alias`。

### 开发服务器

本地页面由 `webpack-dev-server` 从内存里提供。

```js
devServer: { port: 8080, proxy: { '/api': 'http://127.0.0.1:3000' } }
```

改一行也要等一轮打包。本仓库的开发服务器是 Vite，主应用端口是 9000，代理只写在 `apps/console/main/vite.config.ts`。

**最常见的错：** 把 loader 写成从左到右。样式不出现时，先看 `use` 数组右边那一项是不是先执行的解析器。

## 中级

### 长缓存文件名

然后读[配置与拆包](./03-config.md)。线上资源 404 或缓存不更新，先看输出文件名和前缀。

```js
output: { filename: 'js/[name].[contenthash:8].js' }
```

`[contenthash]` 从 4 起使用。内容变了 hash 才变。

### 站点前缀

异步 chunk 从 `publicPath` 去拉。

```js
output: { publicPath: '/admin/' }
```

本仓库 Vite 应用用的是 `base`，例如 blog 的 `/blog/`、主应用生产的 `/main/`。不要把 `publicPath` 写进 `vite.config.ts`。

### 拆包

同步和异步模块都纳入拆包。

```js
splitChunks: { chunks: 'all' }
```

webpack 4 起用它，用来代替更早的 CommonsChunk。本仓库拆包写在 `build.rolldownOptions` 的 `manualChunks`，函数是 `appManualChunks`。

### 源码映射

开发时错误要对上源码，用 `devtool`。

```js
devtool: 'eval-source-map'
```

生产用 `hidden-source-map` 或关掉。本仓库的 Vite 配置没有写 `build.sourcemap`。

### 常量替换

构建期把标识符换成字面量，用 `DefinePlugin`。

```js
new webpack.DefinePlugin({
  'process.env.NODE_ENV': JSON.stringify('production'),
})
```

Vite 里对应的是 `define` 和 `import.meta.env`。本仓库用 `deployTagDefine()` 注入 `import.meta.env.VITE_DEPLOY_TAG`。

## 高级

### 磁盘缓存

webpack 5 把编译缓存写到磁盘，第二次构建会快一截。

```js
cache: { type: 'filesystem' }
```

4 没有这个 `type`。Vite 应用的依赖缓存是 `node_modules/.vite`，用 `vite --force` 清掉，不要加这段 webpack 配置。

### 手写插件

插件类实现 `apply`，在 `compiler` 的钩子上登记回调。

```js
class LogPlugin {
  apply(compiler) {
    compiler.hooks.done.tap('LogPlugin', () => {
      console.log('webpack done');
    });
  }
}
```

放进 `plugins: [new LogPlugin()]` 才会运行。loader 只转换匹配到的文件。这不是本仓库的文件。

### Module Federation

多个独立构建要在运行时共享模块时，用 webpack 5 的联邦插件。

```js
new ModuleFederationPlugin({
  name: 'admin',
  filename: 'remoteEntry.js',
  exposes: { './Widget': './src/Widget.js' },
  remotes: { other: 'other@http://localhost:8081/remoteEntry.js' },
  shared: { react: { singleton: true } },
})
```

`exposes` 把本地模块暴露出去，`remotes` 声明要消费的远端，`shared` 的 `singleton` 让 React 只有一份。本仓库微前端是 qiankun：子应用用 `vite-plugin-qiankun`，主应用在 `apps/console/main/src/utils/qiankun.ts` 里 `registerMicroApps`。

### HMR

开发服务器替换模块时，业务代码可以接住热更新。

```js
if (module.hot) {
  module.hot.accept('./App', () => {});
}
```

React 组件状态要保住，还要 Fast Refresh 插件，单靠 `module.hot` 不够。Vite 的 React 热更新由 `@vitejs/plugin-react` 做，主应用始终注册了它。

### Node polyfill

5 去掉了自动垫上的 `Buffer`、`process`。老库报缺名字时，再写 fallback。

```js
resolve: { fallback: { buffer: false } }
```

`false` 表示明确不垫。某个库确实需要浏览器实现时，再换成对应的包。不要把一整份 polyfill 清单贴进每个项目。本仓库的 Vite 配置没有 `resolve.fallback`。

## 看完你应该能

- 按上表读完三篇，并说明本仓库应用为什么不写 webpack 配置。
- 在老项目里指出 `entry`、`output`、`mode`、一条 loader、一个 plugin。
- 把 CSS 的 loader 按从右到左的顺序放对，并说出 `HtmlWebpackPlugin` 和 `DefinePlugin` 各做什么。
- 用 `publicPath`、`contenthash`、`splitChunks` 和 `devtool` 解释 404、缓存和源码映射。
- 认出 Module Federation 的 `remotes` / `exposes` / `shared`，并知道本仓库走 qiankun。
