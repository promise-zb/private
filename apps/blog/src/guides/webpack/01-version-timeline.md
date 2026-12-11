# 1. webpack 版本时间线

文档默认 webpack 5。读任何配置以前，先看它是 4 还是 5。本仓库应用不走这张表，用 Vite 8。

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 1.x | 2012–2016 | CommonJS 打包、loader 雏形 |
| 2 / 3 | 2016–2017 | Tree shaking 起步、`import()` |
| **4.0** | 2018-02 | `mode`、`splitChunks` 取代 CommonsChunk、零配也能跑 |
| **5.0** | 2020-10 | **持久缓存**、Module Federation、更好的 tree shaking、WASM、不再内置 Node polyfill |
| 5.x 长期 | 2020–今 | 仍是 CRA、大量后台管理系统的基线 |
| 6 | 规划中 | 未作为本笔记默认 |

## 入门

先找 **4.0 / 2018-02** 和 **5.0 / 2020-10** 两行。4 开始有 `mode`，不写也能跑；5 是现在老项目的基线。1.x 到 3 只在特别老的仓库里出现，看到 `CommonsChunkPlugin` 就是 4 以前。

```js
module.exports = {
  mode: 'production',
};
```

`mode` 从 4 才有。它会打开压缩，并设置 `process.env.NODE_ENV`。没有这行的配置，多半还停在更早的版本。

## 初级

每天读老配置，用 4 和 5 的差别判断字段能不能留。

```js
output: {
  filename: 'js/[name].[contenthash:8].js',
}
```

`[contenthash]` 从 4 起用来做长缓存。内容变了 hash 才变，不要用会跟着每次构建乱变的名字。

```js
optimization: {
  splitChunks: { chunks: 'all' },
}
```

4 用 `splitChunks` 取代 CommonsChunk。还写着 `CommonsChunkPlugin` 的文件，要先按 4 的表头改，再谈优化。

**最常见的错：** 把 5 的写法和 4 的插件混在一份配置里。例如 5 已经内置 `output.clean`（5.20 起，用来代替 clean-webpack-plugin），4 却没有这个字段。先对上表的版本，再抄插件。

## 中级

真正维护一个 webpack 5 项目时，看 **5.0 / 2020-10** 那一行带来的三件事：持久缓存、联邦模块、去掉 Node polyfill。

4 会自动填 `Buffer`、`process`。5 去掉了。老库因此报找不到这些名字时，再补 fallback，不要把整套 Node polyfill 加回新代码。

```js
module.exports = {
  resolve: {
    fallback: { buffer: false },
  },
};
```

`buffer: false` 表示明确不垫这个 Node 模块。某个老库确实需要实现时，再换成对应的浏览器包，而不是打开全部 fallback。

和 5 对齐的周边版本：

| 包 | 对齐 |
| --- | --- |
| `webpack-cli` | 4/5 搭配 webpack 5 |
| `webpack-dev-server` | 4.x 配 webpack 5 |
| `html-webpack-plugin` | 5.x |
| `babel-loader` / `ts-loader` / `css-loader` | 跟 webpack 5 |
| `mini-css-extract-plugin` | 生产抽 CSS |
| Module Federation | **≥5.0** 内置 |

什么时候按这张表改：你在改 CRA、Vue CLI 或公司后台的 webpack 4/5。它们冻结之后，新的 SPA 用 Vite。什么时候别动：本仓库的 `apps/*/vite.config.ts`。这里没有 webpack 配置，不要为了「对齐 5」加一份。

Vue CLI / CRA 底层是 webpack 4/5。新项目转向 Vite，就是因为开发不必再整包打一遍。

## 高级

6 还在规划，不作为默认。联邦模块和磁盘缓存是 5 才需要细看的能力。现在只读本仓库的 Vite 配置，用不上也没关系。

```js
module.exports = {
  cache: { type: 'filesystem' },
};
```

这是 5 的持久缓存。二次构建会快很多。4 没有这个 `type`。Module Federation 也要 **≥5.0**，字段是 `name`、`remotes`、`exposes`、`shared`。本仓库微前端用 qiankun，不写这个插件。

## 看完你应该能

- 把一份老配置对上表里的 4 或 5，而不是按 webpack 6 来改。
- 指出 `mode`、`splitChunks`、`contenthash` 从 4 开始。
- 说明 5 不再内置 Node polyfill，以及 `resolve.fallback` 什么时候才写。
- 列出和 webpack 5 搭配的 cli、dev-server、html 插件。
- 说明本仓库新应用用 Vite，而这张表用来读旧项目。
