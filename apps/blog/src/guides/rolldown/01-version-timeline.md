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

两张表的文字保持原样。本仓库根依赖是 `vite: ^8.0.1`，落在 **Vite 8（2026）** 那一行。`package.json` 里有 `oxlint` 和 `oxfmt`（根脚本 `format` 执行 `oxfmt`），没有 `tsdown`，也没有 `rolldown-vite`。

## 入门

### 停在 Vite 8 那一行

看表先停在 **Vite 8（2026）**。默认引擎不再默认调用 Rollup 做生产打包，也不再默认用 esbuild 做依赖预构建和转译。

```bash
vite --version
```

打印 8.x 就对上表。2023–2024 那一行只说明它从哪来，不必按当年的实验配置写项目。

### 为什么要有它

Rollup 产物干净，但是 JS 实现，大项目慢。esbuild 快，插件模型不同，应用拆包没有 Rollup 熟。

```bash
vite build
```

Rolldown 尽量保住 Rollup 插件生态，同时把速度做到 esbuild 这一量级，让 Vite 的开发和生产共用一套打包语义。本仓库的 `vite build` 就是在用这个默认引擎。

### Oxc 负责转换

同家族表的第一行是解析和转译。

```ts
export default { oxc: {} };
```

Vite 8 转换走 Oxc。本仓库配置没有手写这个对象，默认就在用。打包不要写到 `oxc` 里。

### 1.0 的独立 CLI

表的最后一行说稳定期的独立 CLI 也能打库。

```bash
rolldown -c rolldown.config.js
```

本仓库应用不需要为了这一行去加配置文件。应用继续走 `vite build`。

## 初级

### 每天改的是 Vite 字段

Vite 8 的生产文件名交给默认引擎。

```ts
export default {
  build: {
    rolldownOptions: {
      output: { chunkFileNames: 'js/[name]-[hash].js' },
    },
  },
};
```

本仓库还写了 `entryFileNames: 'jse/index-[name]-[hash].js'` 和 `assetFileNames: '[ext]/[name]-[hash].[ext]'`。

### 不要再装预演包

Vite 7 若要同样的行为，得另装表里的 `rolldown-vite`。

```bash
vite --version
```

已经是 8，就用正式的 `vite`。根 `package.json` 只有这一项，版本 `^8.0.1`。两个包一起装会让你不知道 `vite` 命令跑的是哪一个。

### 预构建也走 Rolldown

缓存正常时，预构建选项留空。

```ts
export default {
  optimizeDeps: { rolldownOptions: {} },
};
```

login 的配置写了 `optimizeDeps.include`，列出 `react`、`react-dom`、`react-router-dom`、`antd`。那是「提前纳入预构建」的名单，不是 `rolldownOptions` 的内部参数。

### 旧键映射

看着 2023 年的文章，在 Vite 8 项目里写 `build.rollupOptions`，会落到映射上。

```ts
build: { rolldownOptions: { output: { manualChunks: appManualChunks } } }
```

新代码写 `rolldownOptions`。转换侧同样从 `esbuild` 迁到 `oxc`。八个应用配置都已经是新键。

**最常见的错：** 新代码仍写 `build.rollupOptions` 或 `optimizeDeps.esbuildOptions`。映射期能跑，不代表你该继续写旧键。

## 中级

### 用家族表分清步骤

做应用时，避免装重复的工具。

```bash
pnpm format
```

根脚本 `format` 执行的是 `oxfmt`。`lint` 在应用里执行 `oxlint`。它们不负责打页面。

- Oxc：解析和转译。Vite 8 转换走它。
- Rolldown：打包。`vite build` 和依赖预构建都调用它。
- Oxlint / Oxfmt：lint 和 format。
- Vite：开发服务器，再去调用 Rolldown。
- tsdown：库打包方向，对标 tsup。本仓库没有把应用改成 tsdown。

### 从 7 升到 8 时卸预演包

什么时候按表改依赖：从 Vite 7 升到 8，要卸掉单独的 `rolldown-vite`，改用正式 `vite`。

```bash
vite --version
```

应用已经是 Vite 8，lint 也正常时，不要为了「全家桶」把业务构建改成直接调用 Oxlint 或 tsdown。

### 预构建没有报错就不要填

这是依赖预构建的出口。

```ts
export default {
  optimizeDeps: {
    rolldownOptions: {},
  },
};
```

Rollup 4 的生产配置留在还没升级的旧项目里，不要和这段同时生效。升级依赖后页面仍旧，用 `vite --force` 清 `node_modules/.vite`。

### 本仓库真实挂上的 output

每个应用的 `build.rolldownOptions.output` 是同一组键。

```ts
output: {
  assetFileNames: '[ext]/[name]-[hash].[ext]',
  chunkFileNames: 'js/[name]-[hash].js',
  entryFileNames: 'jse/index-[name]-[hash].js',
  manualChunks: appManualChunks,
}
```

`manualChunks` 的函数来自 `@packages/vite-build-utils`。要改分组时改 `packages/vite-build-utils/manual_chunks.mjs`。

### Node 前提跟着 Vite

Rolldown 作为 Vite 8 的默认引擎，Node 要求沿用 Vite 5 以来的 18+。

```bash
node -v
```

低于 18 时先升级 Node。不要用降 `build.target` 的办法绕过 Node 版本。本仓库的 `build.target` 是 `es2015`，那是产物语法，不是你本机的 Node。

## 高级

### 实验能力和库打包 CLI

应用侧等 Vite 文档把能力标成稳定再开。表里没有把它们写成已经默认开启。

```js
export default {
  input: 'src/index.ts',
  output: { file: 'dist/index.js', format: 'esm' },
  external: ['react'],
};
```

这是独立 `rolldown.config.js` 的形状，字段是 Rollup 的 `input`、`output`、`external`、`plugins`。原文提到的方向还有更灵活的 chunk、模块级持久缓存、Module Federation、full bundle mode（实验）。这里不给它们编配置键。应用继续把文件名和 `manualChunks` 写进 `build.rolldownOptions`。

### 独立 CLI 替代不了的部分

一份 `rolldown.config.js` 打得出 JS 包，打不出本仓库的开发体验。

```ts
export default defineConfig({
  base: '/blog/',
  server: { port: 9002, cors: true, host: true },
  define: deployTagDefine(),
});
```

HTML 入口、HMR、端口、跨域头、`base`、`import.meta.env`、`define`、主应用的 `server.proxy`，都是 Vite 在调度。qiankun 的 `useDevMode` 也挂在 Vite 插件上。把这些挪进 Rolldown 配置，开发服务器不会出现。

### 插件兼容的边界

`resolveId`、`load`、`transform` 这些公开钩子按 Rollup 的方式写。

```ts
{
  name: 'demo',
  resolveId(id) { return null; },
  load(id) { return null; },
  transform(code, id) { return null; },
}
```

依赖 Rollup JS 内部结构的插件会失败。`configureServer` 只存在于 Vite 插件，用来挂开发中间件。Rolldown 的 `plugins` 数组不提供这个钩子。本仓库子应用的插件是 `vite-plugin-qiankun`，主应用是 `@vitejs/plugin-react`。

### 压缩和 minify

Vite 8 的压缩落在 Rolldown 这条链上。

```ts
build: { rolldownOptions: { output: { manualChunks: appManualChunks } } }
```

不要再按 Vite 7 的习惯指定 esbuild 压缩。本仓库没有 `esbuild` 字段，也没有 `build.minify` 的手写覆盖。产物体积不合适时，先看 `appManualChunks` 和动态 `import()`。

### tsdown 不是 8 的别名

家族表最后一行是库打包方向，API 类似下一代 tsup。

```bash
vite build
```

本仓库没有改用 tsdown，也没有 tsup。应用构建保持 `vite build`。workspace 里的 `packages/*` 由 Vite 直接解析源码。

## 看完你应该能

- 把本仓库 Vite 8 对上表里「默认引擎」那一行。
- 说出 Oxc 转译、Rolldown 打包、Vite 提供开发服务器，Oxlint 和 Oxfmt 不打页面。
- 在 Vite 8 里写 `rolldownOptions`，不再新装 `rolldown-vite`。
- 分清 tsdown 是库打包方向，本仓库应用没有改用它。
- 用 `input`、`output`、`external`、`plugins` 描述独立配置，并说明代理、`base`、HMR 仍在 Vite。
- 知道实验中的联邦和 full bundle mode 没有在本仓库的配置里打开，也不要编造它们的键。
