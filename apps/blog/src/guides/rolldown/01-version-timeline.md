# 1. Rolldown 版本与工具链位置

Rolldown 用 Rust 实现 Rollup 那套打包模型。你在本仓库里碰到它，是因为 Vite 8 把生产和依赖预构建都交给了它。先看时间，再决定配置写哪。

| 时间 | 事件 |
| --- | --- |
| 2023–2024 | 公开开发，目标「Rust 实现的 Rollup」 |
| Vite 7 | 可选 `rolldown-vite` 预演 |
| **Vite 8（2026）** | **默认引擎**，不再默认调用 Rollup/esbuild |
| Rolldown **1.0** | 稳定期；独立 CLI 也能打库 |

同家族（Oxc 解析器）：

| 工具 | 角色 |
| --- | --- |
| Oxc | AST/解析/转译 |
| **Rolldown** | 打包 |
| Oxlint | lint |
| Oxfmt | format |
| Vite | 开发服务器 + 调用 Rolldown |
| tsdown | 库打包（生态方向，对标 tsup） |

## 入门

看表先停在 **Vite 8（2026）**。本仓库就是这一行：默认引擎，不再默认调用 Rollup 做生产打包，也不再默认用 esbuild 做依赖预构建和转译。2023–2024 那一行只说明它从哪来，不必按当年的实验配置写项目。

```bash
vite --version
```

打印 8.x 就对上表。开发服务器仍是 Vite，打包才是 Rolldown。

它存在，是因为三边各缺一块：Rollup 产物干净，但是 JS 实现，大项目慢；esbuild 快，插件模型不同，应用拆包没有 Rollup 熟；Rolldown 尽量保住 Rollup 插件生态，同时把速度做到 esbuild 这一量级，让 Vite 的开发和生产共用一套打包语义。

## 初级

每天改的是 Vite 配置，不是 Rolldown 的版本号。Vite 8 的字段：

```ts
export default {
  build: {
    rolldownOptions: {
      output: { chunkFileNames: 'js/[name]-[hash].js' },
    },
  },
};
```

chunk 文件名交给默认引擎。Vite 7 若要同样的行为，得另装表里的 `rolldown-vite`。已经是 8，就不要再装预演包。

```ts
export default {
  optimizeDeps: { rolldownOptions: {} },
};
```

预构建也走 Rolldown。缓存正常时，这个对象留空。

**最常见的错：** 看着 2023 年的文章，在 Vite 8 项目里写 `build.rollupOptions`。新代码写 `rolldownOptions`。旧键还会自动映射一阵，随后弃用。转换侧同样从 `esbuild` 迁到 `oxc`。

## 中级

做应用时，用家族表分清谁负责哪一步，避免装重复的工具。

- Oxc：解析和转译。Vite 8 转换走它。
- Rolldown：打包。`vite build` 和依赖预构建都调用它。
- Oxlint / Oxfmt：lint 和 format，不负责打页面。
- Vite：开发服务器，再去调用 Rolldown。
- tsdown：库打包方向，对标 tsup。本仓库没有把应用改成 tsdown。

什么时候按表改依赖：从 Vite 7 升到 8，要卸掉单独的 `rolldown-vite`，改用正式 `vite`。什么时候别动：应用已经是 Vite 8，lint 也正常。不要为了「全家桶」把业务构建改成直接调用 Oxlint 或 tsdown。

```ts
export default {
  optimizeDeps: {
    rolldownOptions: {},
  },
};
```

这是依赖预构建的出口。没有预构建报错就不要填选项。Rollup 4 的生产配置留在还没升级的旧项目里，不要和这段同时生效。

独立 CLI 到了 Rolldown 1.0 可以打库。本仓库应用不需要为了这一行去加 `rolldown.config.js`。

## 高级

实验能力和库打包 CLI 是后面才拆出来用的。应用侧等 Vite 文档把能力标成稳定再开。现在用不上也没关系。

官方和 Vite 8 的方向包括更灵活的 chunk、模块级持久缓存、Module Federation、full bundle mode（实验）。表里没有把它们写成已经默认开启。

```js
export default {
  input: 'src/index.ts',
  output: { file: 'dist/index.js', format: 'esm' },
  external: ['react'],
};
```

这是独立 `rolldown.config.js` 的形状，字段大体是 Rollup 的 `input`、`output`、`external`、`plugins`。应用继续把同样的意图写进 `build.rolldownOptions`。打库也可以仍用 Rollup 或 tsup，不必为了 1.0 立刻换命令。

## 看完你应该能

- 把本仓库 Vite 8 对上表里「默认引擎」那一行。
- 说出 Oxc 转译、Rolldown 打包、Vite 提供开发服务器。
- 在 Vite 8 里写 `rolldownOptions`，不再新装 `rolldown-vite`。
- 分清 tsdown 是库打包方向，本仓库应用没有改用它。
- 知道实验中的联邦和 full bundle mode 可以先不开。
