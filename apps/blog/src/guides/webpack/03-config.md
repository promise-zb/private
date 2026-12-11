# 3. 配置与拆包

概念那篇解决「字段是什么意思」。这篇解决老项目里真正会改的输出、拆包和缓存。本仓库没有 `webpack.config.js`，应用用 Vite。下面的文件名是 webpack 自己的配置名，不是本仓库的脚本。

## 入门

生产构建的最小文件是 `webpack.config.js`：

```js
const path = require('path');

module.exports = {
  mode: 'production',
  entry: './src/index.js',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'js/[name].[contenthash:8].js',
    clean: true,
  },
};
```

执行 webpack 后，`dist` 里是带 8 位内容 hash 的 JS。`clean: true` 在 webpack 5.20 起内置，每次构建先清输出目录，用来代替 clean-webpack-plugin。

配置想用 TypeScript 时，文件可以叫 `webpack.config.ts`，但要额外准备 ts-node 或 tsx 来加载。能用 JS 就先用 JS，少一件启动工具。

## 初级

每天会改的是文件名 hash、站点前缀、源码映射、磁盘缓存。

**长缓存**

```js
output: { filename: 'js/[name].[contenthash:8].js' }
```

内容不变，文件名就不变，浏览器可以继续用缓存。

**站点前缀**

```js
output: { publicPath: '/admin/' }
```

异步 chunk 和资源都从 `/admin/` 去拉。这是老项目的部署前缀；本仓库 Vite 应用用的是 `base`，例如 `/main/`。

**开发源码映射**

```js
devtool: 'eval-source-map'
```

开发时错误能对上源码。生产用 `hidden-source-map` 或关掉，避免把完整源码公开出去。

**二次构建**

```js
cache: { type: 'filesystem' }
```

webpack 5 把缓存写到磁盘，下次构建会快一截。4 没有这个 `type`。

**最常见的错：** `publicPath` 少了子路径。HTML 能打开，网络里异步 chunk 请求的是站点根上的 `/js/...`，实际文件在 `/admin/js/...`，于是 404。先改 `publicPath`，不要先改路由代码。

路由懒加载写在页面里，是一句动态 `import('./page.js')`，不写进 `webpack.config.js`。它会再产出一个异步块。这些块怎么合并，由下面的 `splitChunks` 决定。

5 去掉了 Node polyfill。老库报 `Buffer` 或 `process` 缺失时，再写 `resolve.fallback`，不要默认垫一整套。loader 顺序仍然从右到左，CSS 不生效时先看 `use` 数组，这篇不再展开。

## 中级

包大了才拆。一份控制在 15 行内的配置，把输出前缀和默认拆包放在一起：

```js
const path = require('path');
module.exports = {
  mode: 'production',
  entry: './src/index.js',
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'js/[name].[contenthash:8].js',
    publicPath: '/admin/',
    clean: true,
  },
  optimization: {
    splitChunks: { chunks: 'all' },
    runtimeChunk: 'single',
  },
};
```

- `splitChunks.chunks: 'all'`：同步、异步模块都参与拆分。webpack 4 起用它，代替 CommonsChunk。
- `runtimeChunk: 'single'`：运行时单独成块，业务 hash 变化时，运行时的缓存更稳。
- `publicPath`：和线上子路径一致。本地 `webpack-dev-server` 若页面在根上，开发配置里可以是 `/`，不要把生产前缀抄进开发却不看网络面板。
- `clean`：只清 `output.path`，不要手删整个仓库。

发版后看一次网络面板。文档先要 HTML，再要带 hash 的入口 JS。切到懒加载路由时，还应出现一个异步 JS，地址前缀是 `publicPath`。这个请求若打到域名根上，就是前缀错了。入口和依赖的 hash 每次一起变，再考虑已经写上的 `runtimeChunk`，不要先加很多分组。

`cacheGroups` 是下一步才加的对象：`test` 匹配 `node_modules`，`name` 固定成 `vendor`，`chunks` 仍是 `all`。它把依赖再收成一个具名文件。

什么时候用：老 webpack 应用的 vendor 已经大到每次发版都让用户重下，默认拆包不够。什么时候别动：默认 `splitChunks` 已经把大依赖拆开，就不要再加很多 `cacheGroups`，名字一多，缓存策略更难对。本仓库是 Vite，拆包写在 `build.rolldownOptions` 的 `manualChunks`，不要另起一份 webpack。新的 SPA 优先 Vite。库优先 Rollup、tsup 或 tsdown。

只有公司脚手架锁死、或已经有一堆自定义 loader、或确实在用 Module Federation 时，才继续改 webpack。

开发服务器不在这 15 行里。需要本地页面时再加 `devServer.proxy`，把 `/api` 转到本机接口。HMR 用 `module.hot`，React 还要 Fast Refresh 插件，只开 devServer 不会保住组件状态。

生产和开发的 `publicPath` 经常不同。开发页面在网站根上时用 `/`，生产挂在子路径时用 `/admin/` 这种前缀。分成两份配置，或按环境变量分支，不要在生产构建里留着开发代理。

多份 React 也是老项目的常见症状：页面上钩子报错，或样式错乱。先用 `resolve.alias` 把 `react` 和 `react-dom` 指到同一份物理路径。没有联邦时，不要为了这个去加 Module Federation。

## 高级

多个独立构建的应用要在运行时共享模块，才用 Module Federation，而且要 webpack **≥5**。本仓库微前端是 qiankun，不是联邦。现在用不上也没关系。

```js
new ModuleFederationPlugin({
  name: 'admin',
  filename: 'remoteEntry.js',
  exposes: { './Widget': './src/Widget.js' },
  shared: { react: { singleton: true } },
})
```

`name` 是这个应用的联邦名。`exposes` 把本地模块暴露出去。对方用 `remotes` 指向这里的 `remoteEntry.js`。`shared` 里的 `singleton` 让 React 只有一份，用来避免页面上挂两份 React。没有这个症状时，不要先把所有依赖都标成 singleton。

另一件容易和联邦搅在一起的是 `resolve.alias`：不用联邦、只是打包进了两份 React 时，用 alias 指到同一份物理路径即可。不要为了消警告就引入联邦。

源码映射也别和联邦混在一个问题上。开发用 `devtool: 'eval-source-map'`，栈能对上源码。生产用 `hidden-source-map`，或直接关掉。完整 sourcemap 公开出去，等于把源码也部署了。

5 去掉 Node polyfill 之后，老库缺 `Buffer` 或 `process` 会在运行时才爆。那时再写 `resolve.fallback`，缺哪个补哪个。不要把一份网上的 polyfill 清单整段贴进每个项目。

`output.clean` 只删输出目录。webpack 5.20 起内置这个字段，用来代替 clean-webpack-plugin。更早的 5 小版本没有它，要先对时间线再开。本仓库的页面不走 webpack，这些坑只在你打开老配置时用得上。

配置能跑之后，先别继续加插件。多一个 loader 就多一次全量转换，老项目变慢常常是从这里开始的。

## 看完你应该能

- 写一份带 `contenthash` 和 `clean` 的 `webpack.config.js`。
- 用 `publicPath` 解释异步 chunk 的 404，并改到正确的子路径。
- 加上 `splitChunks` 和 `runtimeChunk`，并说出什么时候不要再加 `cacheGroups`。
- 在业务代码里用 `import()` 拆出异步页面。
- 认出联邦配置，并确认本仓库该看 qiankun 而不是 `ModuleFederationPlugin`。
