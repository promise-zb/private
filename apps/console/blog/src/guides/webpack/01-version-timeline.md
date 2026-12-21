# 1. webpack 版本时间线

文档默认 webpack 5。读任何配置以前，先看它是 4 还是 5。本仓库应用不走这张表，用 Vite 8。根 `package.json` 没有 `webpack` 这一项。

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 1.x | 2012–2016 | CommonJS 打包、loader 雏形 |
| 2 / 3 | 2016–2017 | Tree shaking 起步、`import()` |
| **4.0** | 2018-02 | `mode`、`splitChunks` 取代 CommonsChunk、零配也能跑 |
| **5.0** | 2020-10 | **持久缓存**、Module Federation、更好的 tree shaking、WASM、不再内置 Node polyfill |
| 5.x 长期 | 2020–今 | 仍是 CRA、大量后台管理系统的基线 |
| 6 | 规划中 | 未作为本笔记默认 |

表里的版本号和时间保持原样。1.x 到 3 只在特别老的仓库里出现。你打开的若是本仓库的 `vite.config.ts`，用 Vite 那篇的 **8.0 / 2026**。

## 入门

### 先找 4 和 5 两行

先找 **4.0 / 2018-02** 和 **5.0 / 2020-10**。4 开始有 `mode`，不写也能跑；5 是现在老项目的基线。

```js
module.exports = {
  mode: 'production',
};
```

`mode` 从 4 才有。它会打开压缩，并设置 `process.env.NODE_ENV`。

### 看见 CommonsChunk 就是 4 以前

1.x 到 3 的拆包插件名字还是 CommonsChunk。

```js
plugins: [new webpack.optimize.CommonsChunkPlugin({ name: 'vendor' })]
```

看到这个构造函数，先按 4 的表头改成 `optimization.splitChunks`，再谈缓存。本仓库没有这份插件。

### 在老项目里印版本

配置能跑之前，先确认二进制是哪一代。

```bash
npx webpack --version
```

这是老项目里的命令，不是本仓库 `package.json` 的脚本。本仓库看 Vite 用 `vite --version`，根依赖是 `vite: ^8.0.1`。

### 2 和 3 带来动态导入

2016–2017 那一行开始有 tree shaking 的起步，以及 `import()`。

```js
const page = import('./page.js');
```

动态 `import()` 到 4、5 仍然是拆异步 chunk 的写法。路由懒加载写在页面里，不写进配置的 `entry`。

## 初级

### contenthash 从 4 开始

每天读老配置，用 4 和 5 的差别判断字段能不能留。

```js
output: {
  filename: 'js/[name].[contenthash:8].js',
}
```

内容变了 hash 才变。`[hash]` 会跟着每次构建变，长缓存用 `[contenthash]`。

### splitChunks 取代 CommonsChunk

4 用 `optimization.splitChunks` 做拆包。

```js
optimization: {
  splitChunks: { chunks: 'all' },
}
```

`chunks: 'all'` 让同步和异步模块都参与。还写着 `CommonsChunkPlugin` 的文件，要先换成这段。

### output.clean 是 5.20 以后

5 已经内置清空输出目录的字段。

```js
output: { clean: true }
```

webpack 5.20 起用它代替 clean-webpack-plugin。4 没有这个字段。更早的 5 小版本也没有，先对上 `npx webpack --version` 再开。

### 持久缓存是 5 的 type

二次构建变快，靠磁盘缓存。

```js
cache: { type: 'filesystem' }
```

这行只属于 **5.0 / 2020-10** 之后。4 的缓存没有这个 `type`。

**最常见的错：** 把 5 的写法和 4 的插件混在一份配置里。例如 5 的 `output.clean` 抄进 webpack 4，配置会直接报不认识的字段。先对上表的版本，再抄插件。

### Node 18 不是 webpack 这张表的门槛

Vite 5 起要求 Node 18+。webpack 5 的表没有把 Node 18 写成自己的一行。

```bash
node -v
```

你在本仓库里跑 `vite` 时，Node 仍要满足 Vite 那篇的 18+。读老 webpack 项目时，以那个项目的 engines 为准。

## 中级

### 5 去掉了 Node polyfill

真正维护一个 webpack 5 项目时，看 **5.0 / 2020-10** 带来的三件事：持久缓存、联邦模块、去掉 Node polyfill。

```js
module.exports = {
  resolve: {
    fallback: { buffer: false },
  },
};
```

4 会自动填 `Buffer`、`process`。5 去掉了。`buffer: false` 表示明确不垫这个 Node 模块。某个老库确实需要实现时，再换成对应的浏览器包。

### 联邦模块要 5.0 以上

Module Federation 写在 5 的内置插件里。

```js
new ModuleFederationPlugin({
  name: 'admin',
  filename: 'remoteEntry.js',
  exposes: { './Widget': './src/Widget.js' },
  shared: { react: { singleton: true } },
})
```

字段是 `name`、`filename`、`remotes`、`exposes`、`shared`。本仓库微前端用 qiankun，不写这个插件。

### 和 5 对齐的周边版本

周边包要和 webpack 5 一起升。

| 包 | 对齐 |
| --- | --- |
| `webpack-cli` | 4/5 搭配 webpack 5 |
| `webpack-dev-server` | 4.x 配 webpack 5 |
| `html-webpack-plugin` | 5.x |
| `babel-loader` / `ts-loader` / `css-loader` | 跟 webpack 5 |
| `mini-css-extract-plugin` | 生产抽 CSS |
| Module Federation | **≥5.0** 内置 |

`html-webpack-plugin` 5 才能喂给 webpack 5。4 的 html 插件不要留在 5 的项目里。

### devServer 跟着周边表走

本地服务不是 webpack 核心里的一个 `mode`，要装 `webpack-dev-server`。

```js
devServer: {
  port: 8080,
  hot: true,
  proxy: { '/api': 'http://127.0.0.1:3000' },
}
```

表里写的是 dev-server 4.x 配 webpack 5。本仓库没有这个依赖。主应用的端口和代理在 `server.port`、`server.proxy`。

### tree shaking 在 5 更严格

5 的 tree shaking 比 2 / 3 那一行的起步更完整。包的 `sideEffects` 标错时，CSS 会被摇掉。

```json
{ "sideEffects": ["**/*.css"] }
```

CSS 不要放进 `sideEffects: false` 的范围。没有测量数据时，不要为了体积把整个仓库标成无副作用。

### 什么时候还改 webpack

你在改 CRA、Vue CLI 或公司后台的 webpack 4/5 时，按这张表改。

```bash
npx webpack --mode production
```

它们冻结之后，新的 SPA 用 Vite。本仓库的 `apps/console/*/vite.config.ts` 不要为了「对齐 5」加一份 webpack。Vue CLI / CRA 底层是 webpack 4/5，开发时也要整包打一遍，所以新项目改用 Vite 的原生 ESM。

## 高级

### 6 不作为默认

表的最后一行写着 6 还在规划。现有配置按 5 读。

```bash
npx webpack --version
```

打印出 5.x 就用 5 的字段：`cache.type`、`output.clean`、Module Federation。不要按一篇「webpack 6 将要」的草稿改正在运行的配置。

### 持久缓存的目录

`cache.type` 设成 `filesystem` 之后，缓存落在 `node_modules/.cache/webpack` 一类目录里。

```js
cache: {
  type: 'filesystem',
  buildDependencies: { config: [__filename] },
}
```

`buildDependencies.config` 把配置文件算进缓存键。改了 `webpack.config.js` 会让缓存失效。本仓库清依赖预构建用 `vite --force`，那是另一套目录 `node_modules/.vite`。

### 联邦的 shared 策略

`singleton: true` 让运行时只保留一份 React。版本不一致时还可以写 `requiredVersion`。

```js
shared: {
  react: { singleton: true, requiredVersion: '^18.0.0' },
  'react-dom': { singleton: true, requiredVersion: '^18.0.0' },
}
```

没有「页面上两份 React」这个症状时，不要把所有依赖都标成 singleton。本仓库 login 用 Vite 的 `resolve.dedupe` 收束 React，其它应用没有这段。

### WASM 和资源模块是 5 的默认能力

5 用 Asset Modules 代替 `file-loader`，也可以把 `.wasm` 当模块引入。

```js
{ test: /\.png$/, type: 'asset/resource' }
```

`asset/resource` 发出单独文件，`asset/inline` 变成 data URL，`asset` 按体积自动选。新的图片规则用 `type`，不要再加 4 时代的 `file-loader`。

### 本仓库怎么对上这张表

打开 `apps/console/main/vite.config.ts` 时，你不在 webpack 5 那一行上。

```bash
vite --version
```

8.x 的生产打包是 Rolldown。webpack 的 `splitChunks` 在这里对应 `manualChunks: appManualChunks`。`HtmlWebpackPlugin` 在这里对应 Vite 以 `index.html` 为入口。`DefinePlugin` 对应 `define: deployTagDefine()`。

## 看完你应该能

- 把一份老配置对上表里的 4 或 5，而不是按 webpack 6 来改。
- 指出 `mode`、`splitChunks`、`contenthash` 从 4 开始，`cache.filesystem` 和 Module Federation 从 5 开始。
- 说明 5 不再内置 Node polyfill，以及 `resolve.fallback` 什么时候才写。
- 列出和 webpack 5 搭配的 cli、dev-server、html 插件、抽 CSS 插件。
- 说明 `output.clean` 要 webpack 5.20 起才内置。
- 说明本仓库新应用用 Vite 8，而这张表用来读旧项目。
