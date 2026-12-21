# 3. 配置与拆包

概念那篇解决「字段是什么意思」。这篇解决老项目里真正会改的输出、拆包和缓存。本仓库没有 `webpack.config.js`，应用用 Vite。下面的文件名是 webpack 自己的配置名，不是本仓库的脚本。本仓库应用的构建命令是 `vite build`，前面还会跑 `scripts/deploy/emit_deploy_tag_env.mjs` 和 `tsc -b`。

## 入门

### 生产构建的最小文件

`webpack.config.js` 放在老项目根上，webpack 会自动读它。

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

执行 webpack 后，`dist` 里是带 8 位内容 hash 的 JS。`clean: true` 在 webpack 5.20 起内置，每次构建先清输出目录。

### 配置文件也可以是 TypeScript

文件可以叫 `webpack.config.ts`，但要额外准备加载器来执行它。

```bash
npx webpack --config webpack.config.js
```

能用 JS 就先用 JS。本仓库的应用配置是 `vite.config.ts`，由 Vite 自己加载，不需要为 webpack 再装 ts-node。

### 命令行覆盖 mode

文件里写了 `mode`，临时构建仍可以用参数覆盖。

```bash
npx webpack --mode development
```

这是老项目的命令。本仓库开发用 `vite`，生产用应用脚本里的 `vite build`。

### 看一次产物再谈拆包

先确认入口文件出现在 `output.path`，再加 `splitChunks`。

```bash
npx webpack
```

`dist/js/` 下应该有带 contenthash 的文件。目录是空的，先查 `entry` 和 `path`，不要先加 `cacheGroups`。

## 初级

### 长缓存

内容不变，文件名就不变，浏览器可以继续用缓存。

```js
output: { filename: 'js/[name].[contenthash:8].js' }
```

异步块的名字用 `chunkFilename`，模板同样带 `[contenthash]`。只给入口加 hash、异步块用固定名字时，懒加载页面会一直拿旧文件。

### 站点前缀

异步 chunk 和资源都从 `publicPath` 去拉。

```js
output: { publicPath: '/admin/' }
```

HTML 能打开，网络里异步 chunk 请求的是站点根上的 `/js/...`，实际文件在 `/admin/js/...`，于是 404。先改 `publicPath`。本仓库 Vite 的对应字段是 `base`：blog 是 `/blog/`，主应用生产是 `/main/`。

### 开发源码映射

开发时错误能对上源码。

```js
devtool: 'eval-source-map'
```

`eval-source-map` 重建快，适合本地。生产用 `hidden-source-map` 或 `false`。`source-map` 会把完整映射公开到网站上。本仓库 Vite 配置没有 `build.sourcemap`，排错时再临时打开。

### 二次构建

webpack 5 把缓存写到磁盘。

```js
cache: { type: 'filesystem' }
```

4 没有这个 `type`。改了 loader 却仍看到旧产物时，删掉 `node_modules/.cache/webpack` 再构建。本仓库依赖预构建的缓存目录是 `node_modules/.vite`。

### 路由懒加载不写进配置

动态导入写在页面里，会再产出一个异步块。

```js
const Page = () => import('./page.js');
```

这些块怎么合并，由 `splitChunks` 决定。不要把每个页面都写进 `entry`，否则它们会进首屏。Vite 里同样用动态 `import()`，拆包函数 `appManualChunks` 只处理 `node_modules`。

**最常见的错：** `publicPath` 少了子路径。先改 `publicPath`，不要先改路由代码。开发和生产的前缀经常不同：开发页面在网站根上时用 `/`，生产挂在子路径时用 `/admin/`。分成两份配置，或按环境变量分支。

### 5 的 Node 模块

老库报 `Buffer` 或 `process` 缺失时，再写 `resolve.fallback`。

```js
resolve: { fallback: { buffer: false, process: false } }
```

缺哪个补哪个。不要默认垫一整套。loader 顺序仍然从右到左，CSS 不生效时先看 `use` 数组。

### DefinePlugin 的值要 JSON.stringify

标识符会被替换成你给出的表达式。

```js
new webpack.DefinePlugin({
  'process.env.NODE_ENV': JSON.stringify('production'),
})
```

写成字符串 `'production'` 而不 `JSON.stringify`，会变成一个变量名而不是字符串字面量。`mode: 'production'` 已经会设置 `NODE_ENV`，不要再定义一遍互相矛盾的值。

### HtmlWebpackPlugin 写文件名

模板里留一个根节点，插件负责插入脚本。

```js
new HtmlWebpackPlugin({
  template: './public/index.html',
  filename: 'index.html',
})
```

`filename` 相对 `output.path`。多页时每个页面一个插件实例。Vite 不生成这份 HTML，它从应用目录的 `index.html` 出发，按 `base` 改写资源 URL。

## 中级

### 默认拆包

一份控制在十几行内的配置，把输出前缀和默认拆包放在一起。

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

`splitChunks.chunks: 'all'` 让同步、异步模块都参与拆分。`runtimeChunk: 'single'` 把运行时单独成块，业务 hash 变化时，运行时的缓存更稳。

### cacheGroups 是下一步

默认拆包不够时，再把 `node_modules` 收成具名文件。

```js
splitChunks: {
  chunks: 'all',
  cacheGroups: {
    vendor: {
      test: /[\\/]node_modules[\\/]/,
      name: 'vendor',
      chunks: 'all',
    },
  },
}
```

`name` 一多，缓存策略更难对。默认 `splitChunks` 已经把大依赖拆开时，不要再加很多组。本仓库是 Vite，拆包写在 `build.rolldownOptions` 的 `manualChunks`，函数 `appManualChunks` 把 React 收成 `react-vendor`，其余依赖收成 `vendor`。

### 发版后看网络面板

文档先要 HTML，再要带 hash 的入口 JS。

```text
/admin/js/main.a1b2c3d4.js
/admin/js/src_page_js.e5f6g7h8.js
```

切到懒加载路由时，还应出现一个异步 JS，地址前缀是 `publicPath`。这个请求若打到域名根上，就是前缀错了。入口和依赖的 hash 每次一起变，再考虑已经写上的 `runtimeChunk`。

### 开发和生产的 publicPath

本地 `webpack-dev-server` 若页面在根上，开发配置里可以是 `/`。

```js
output: { publicPath: process.env.NODE_ENV === 'production' ? '/admin/' : '/' }
```

不要把生产前缀抄进开发却不看网络面板，也不要在生产构建里留着开发代理。本仓库主应用用 `loadEnv` 读 `NODE_ENV`，开发 `base` 是 `/`，生产是 `/main/`。子应用的 `base` 始终是子路径。

### devServer 不在那 15 行里

需要本地页面时再加代理和热更新。

```js
devServer: {
  port: 8080,
  hot: true,
  proxy: { '/api': 'http://127.0.0.1:3000' },
}
```

HMR 用 `module.hot`，React 还要 Fast Refresh 插件。只开 devServer 不会保住组件状态。本仓库主应用 `server.proxy` 把 `/blog` 等前缀转到 9002 等端口，并带 `ws: true`，好让子应用的热更新 websocket 通过。

### resolve.alias 收束 React

页面上钩子报错，或样式错乱，先把 `react` 和 `react-dom` 指到同一份。

```js
resolve: {
  alias: {
    react: path.resolve(__dirname, 'node_modules/react'),
    'react-dom': path.resolve(__dirname, 'node_modules/react-dom'),
  },
}
```

没有联邦时，不要为了这个去加 Module Federation。本仓库 login 的 Vite 配置用 `resolve.dedupe`。

### 只有这些情况继续改 webpack

公司脚手架锁死、已经有一堆自定义 loader、或确实在用 Module Federation 时，才继续改 webpack。

```bash
npx webpack --mode production
```

新的 SPA 用 Vite。库用 Rollup、tsup 或 tsdown。本仓库应用是第一种，库打包那几篇用来读工具，仓库自己的 `packages/*` 由 Vite 在 workspace 里解析源码。

### 压缩已经包含在 mode 里

`mode: 'production'` 会打开 `optimization.minimize`。

```js
optimization: { minimize: true }
```

再挂一个 Terser 插件之前，先看包体积是不是入口没拆，而不是压缩没开。Vite 8 的压缩落在 Rolldown 这条链上，本仓库没有指定 esbuild 压缩。

## 高级

### Module Federation 的四个字段

多个独立构建的应用要在运行时共享模块，才用 Module Federation，而且要 webpack **≥5**。

```js
const { ModuleFederationPlugin } = require('webpack').container;

plugins: [
  new ModuleFederationPlugin({
    name: 'admin',
    filename: 'remoteEntry.js',
    exposes: { './Widget': './src/Widget.js' },
    remotes: { shop: 'shop@http://localhost:8082/remoteEntry.js' },
    shared: { react: { singleton: true } },
  }),
]
```

`name` 是这个应用的联邦名。`filename` 是宿主去拉的清单。`exposes` 把本地模块暴露出去。对方用 `remotes` 指向这里的 `remoteEntry.js`。`shared` 里的 `singleton` 让 React 只有一份。

### 宿主怎么消费

宿主的 `remotes` 写上远端名字和清单地址，业务代码按那个名字导入。

```js
remotes: { admin: 'admin@http://localhost:8081/remoteEntry.js' }
```

```js
const Widget = React.lazy(() => import('admin/Widget'));
```

`admin/Widget` 的前半是 `remotes` 的键，后半是对方 `exposes` 的键。清单 404 时先查 `filename` 和 `publicPath`，不要先改组件。本仓库没有这种导入。子应用入口是各自的 `base` 加上 HTML，由 qiankun 拉取。

### shared 的 requiredVersion

单例还要约束版本，避免宿主把不兼容的 React 塞给远程组件。

```js
shared: {
  react: { singleton: true, requiredVersion: '^18.0.0' },
  'react-dom': { singleton: true, requiredVersion: '^18.0.0' },
}
```

没有两份 React 的症状时，不要把 lodash 之类也标成 singleton。版本对不上时，联邦会在运行时警告，构建仍可能成功。

### 源码映射和联邦是两件事

开发用 `eval-source-map`，栈能对上源码。生产用 `hidden-source-map`，或直接关掉。

```js
devtool: 'hidden-source-map'
```

完整 sourcemap 公开出去，等于把源码也部署了。映射文件丢失不会导致 `remoteEntry.js` 404。404 先看 `publicPath`。

### fallback 按缺的名字补

5 去掉 Node polyfill 之后，老库缺 `Buffer` 或 `process` 会在运行时才爆。

```js
resolve: {
  fallback: { buffer: require.resolve('buffer/') },
}
```

这行只在确认某个依赖要在浏览器里用 `Buffer` 时才写。`false` 用来明确拒绝。不要把一份网上的 polyfill 清单整段贴进每个项目。本仓库的 Vite 应用没有这个字段。

### output.clean 的范围

`output.clean` 只删输出目录。

```js
output: { path: path.resolve(__dirname, 'dist'), clean: true }
```

不要把 `path` 指到仓库根。webpack 5.20 起内置这个字段。更早的 5 小版本用 clean-webpack-plugin。本仓库根上的 `pnpm build` 会 `rm -rf dist` 再构建全部应用，那是仓库脚本，不是 webpack 的 `clean`。

### 插件变多时构建变慢

多一个 loader 就多一次全量转换。

```js
{ test: /\.js$/, use: ['babel-loader'], exclude: /node_modules/ }
```

`exclude` 写上 `node_modules`。老项目变慢时，先看是不是每条 rule 都扫了依赖，再看 `cache.type` 是不是还没开。本仓库的转换在 Vite 8 里走 Oxc，依赖预构建走 Rolldown，不靠这条 babel rule。

### 和本仓库字段的对照

读完老配置，回到 Vite 时按这张表找字段。

| webpack | 本仓库 |
| --- | --- |
| `entry` | 应用目录的 `index.html` |
| `output.publicPath` | `base` |
| `output.path` | `build.outDir`，例如 `../../../dist/blog` |
| `devtool` | 配置里目前没有 `build.sourcemap` |
| `devServer.proxy` | 只有主应用的 `server.proxy` |
| `splitChunks` | `manualChunks: appManualChunks` |
| `DefinePlugin` | `define: deployTagDefine()` |
| Module Federation | qiankun 与 `vite-plugin-qiankun` |

不要为了对照表在 `apps/` 里新增 `webpack.config.js`。

## 看完你应该能

- 写一份带 `contenthash`、`publicPath` 和 `clean` 的 `webpack.config.js`。
- 用 `publicPath` 解释异步 chunk 的 404，并改到正确的子路径。
- 加上 `splitChunks` 和 `runtimeChunk`，并说出什么时候再加 `cacheGroups`。
- 在业务代码里用 `import()` 拆出异步页面，并用 `DefinePlugin`、`HtmlWebpackPlugin` 完成常量和 HTML。
- 写出联邦的 `name`、`filename`、`exposes`、`remotes`、`shared`。
- 把这些字段对回本仓库的 `base`、`outDir`、`server.proxy`、`appManualChunks` 和 qiankun。
