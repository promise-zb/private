# 1. Vite 版本时间线

Vite 自己不实现一套打包算法，它调度别的工具。8 之前是 esbuild（依赖优化、转译）加 Rollup（生产打包）。8 起默认换成 Rolldown + Oxc。查配置以前，先用这张表对上版本。

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 1.x | 2020 | 早期，绑定 Vue |
| **2.0** | 2021-02 | 框架无关、插件 API 定型 |
| 3 | 2022 | 相对 2 的小破坏（Polyfill 等） |
| 4 | 2023 | CJS Node API 弃用路径、SWC 可选 |
| **5.0** | 2023-11 | Rollup 4、Node 18+ |
| 6 | 2024-11 | Environment API（多环境：client/ssr/自定义） |
| 7 | 2025 | 过渡；可用 `rolldown-vite` 预演 |
| **8.0** | 2026 | **默认 Rolldown + Oxc**，取代 esbuild（依赖优化/转译）和 Rollup（生产打包） |

表里的数字和时间保持原样。本仓库根依赖是 `vite: ^8.0.1`，落在最后一行。读别的年份的文章时，先找到对应行，再决定字段能不能抄。

## 入门

### 先认粗体的 8.0

看表先找粗体的 **8.0 / 2026**。1.x 还绑着 Vue，2.0 之后才框架无关。

```bash
vite --version
```

打印出 8.x，就按最后一行读文档：生产打包和依赖预构建都是 Rolldown，转译是 Oxc。

### 1.x 只说明起源

2020 那一行的 Vite 还和 Vue 绑在一起。

```bash
vite --version
```

你写 React 应用，对上 2.0 以后即可。本仓库的插件是 `@vitejs/plugin-react`，不是 Vue 那套。

### 2.0 把插件 API 定下来

2021-02 之后，插件钩子的形状稳定下来，后来的版本接着用。

```ts
{
  name: 'demo',
  transform(code) {
    return code;
  },
}
```

`transform` 从这一行开始就能在社区插件里见到。Vite 8 仍接收这套钩子。

### Node 版本跟 5.0 那一行走

**5.0** 写明 Node 18+。后面的 6、7、8 沿用这条线。

```bash
node -v
```

版本号大于等于 18，才和表里 5.0 之后的行匹配。低于 18 时先升级 Node。

## 初级

### 用改名表写新字段

每天改配置时，用 8 相对 7 的改名表，不要混用旧键。

| 7 及以前 | 8 |
| --- | --- |
| `build.rollupOptions` | `build.rolldownOptions`（旧键会兼容一阵） |
| `optimizeDeps.esbuildOptions` | `optimizeDeps.rolldownOptions` |
| `esbuild: { jsxInject }` | `oxc: { ... }` |
| `transformWithEsbuild` | `transformWithOxc` |

新代码写成右边那一列。

### 生产文件名交给 Rolldown

`build.rolldownOptions` 对应改名表第一行的新键。

```ts
export default {
  build: {
    rolldownOptions: {
      output: { chunkFileNames: 'js/[name]-[hash].js' },
    },
  },
};
```

本仓库每个应用都写了这层，并且还写了 `entryFileNames` 和 `assetFileNames`。

### 预构建的新字段

依赖预构建的选项走 `optimizeDeps.rolldownOptions`。

```ts
export default {
  optimizeDeps: { rolldownOptions: {} },
};
```

本仓库只有 `apps/console/login/vite.config.ts` 写了 `optimizeDeps`，内容是 `include` 数组，没有填 `rolldownOptions`。没有报错就不要往对象里填。

### 转换从 esbuild 换到 Oxc

JSX 和 TypeScript 的转换在 8 里走 Oxc。

```ts
export default {
  oxc: {},
};
```

本仓库配置没有手写 `oxc`。默认转换已经够用。旧文章里的 `esbuild: { jsxInject }` 对不上现在这条链。

### 旧键还会映射一阵

`build.rollupOptions` 在 8 里仍可能被映射到新字段，并提示弃用。

```ts
build: {
  rolldownOptions: {
    output: { chunkFileNames: 'js/[name]-[hash].js' },
  },
}
```

映射期能编过，新代码仍写 `rolldownOptions`。本仓库各应用配置都已经是新键。

**最常见的错：** 升级到 8 以后，还按博客改 `build.rollupOptions` 或 `esbuild`。页面也许还能编过，但你改的不是现在这条链。新字段用改名表右边那一列。

## 中级

### 5.0 是 Rollup 4

读老项目时，用表把「那一年的 Vite」翻译成「底下是谁在打包」。

| 你在表里看到 | 配置上意味着 |
| --- | --- |
| **5.0**（2023-11） | 生产打包是 Rollup 4，Node 要 18+ |
| 6（2024-11） | 有 Environment API，能区分 client、ssr、自定义环境 |
| 7（2025） | 仍是过渡版，要用 Rolldown 得另装 `rolldown-vite` |
| **8.0**（2026） | 默认就是 Rolldown，不必再装预览包 |

本仓库各应用按 8 写。6 的多环境、7 的 `rolldown-vite` 都不要搬进现有配置。

### 3 和 4 是中间的小步

表里 `3 | 2022` 是相对 2 的小破坏，Polyfill 相关。`4 | 2023` 开始走 CJS Node API 的弃用路径，SWC 变成可选项。

```bash
vite --version
```

这两行用来读旧文章。本仓库不是 3，也不是 4，不要按那两年的默认值改 `apps/console/*/vite.config.ts`。

### 6 的多环境

2024-11 的 Environment API 能把 client、ssr、自定义环境拆开配。

```ts
export default {
  build: { ssr: 'src/entry-server.ts' },
};
```

这只说明 6 以后「可以」区分环境。本仓库没有 `environments` 字段，也没有 `build.ssr`。浏览器应用继续用一份配置。

### 7 的预演包

Vite 7 那一行的 `rolldown-vite` 是预演包，用来在正式 8 之前试用 Rolldown。

```bash
vite --version
```

已经打印 8.x 时，继续用正式的 `vite`。根 `package.json` 只有 `vite`，没有 `rolldown-vite`。

### 配套包按 8 来用

插件和测试可以跟 Vite 配置放在一起理解。

| 包 | 说明 |
| --- | --- |
| `@vitejs/plugin-react` | Babel 或 oxc/swc 做 Fast Refresh；本仓库在用 |
| `@vitejs/plugin-vue` | Vue 3 SFC |
| `vite-plugin-qiankun` | 本仓库子应用 |
| Vitest | 测试，配置可与 Vite 共享 |

根依赖里有 `@vitejs/plugin-react`。子应用的 `dependencies` 里有 `vite-plugin-qiankun`。本仓库应用不是 Vue，没有装 `@vitejs/plugin-vue`。

### 什么时候才改插件列表

从 7 或更早的示例迁到本仓库，或依赖声明不是 `^8` 时，才对照上表改字段。

```ts
plugins: [react()]
```

应用已经是 Vite 8，热更新也正常时，保持现有 `plugins`。主应用是 `react()`。子应用开发期是 qiankun，生产再加 `react()`。

## 高级

### 插件钩子在 8 上仍按 Rollup 形状写

社区插件多数还能用，因为钩子名字没换。

```ts
export function stripDebugger() {
  return {
    name: 'strip-debugger',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      if (!id.includes('/src/')) return null;
      return code.replaceAll('debugger;', '');
    },
  };
}
```

`resolveId`、`load`、`transform` 仍是解析、读取、改写。插件若依赖 Rollup 的 JS 内部对象，会在 8 上失败。先看它是不是碰了内部实现，再决定要不要换插件。这段函数是教学形状，仓库里没有这个文件。

### configureServer 仍是 Vite 的钩子

Rolldown 负责打包，开发服务器中间件仍写在 Vite 插件上。

```ts
{
  name: 'demo-mw',
  configureServer(server) {
    server.middlewares.use((req, res, next) => next());
  },
}
```

本仓库主应用把微应用转发写在 `server.proxy`，没有另写这个钩子。要挂中间件时用 `configureServer`，不要写进 `rolldownOptions`。

### 依赖预构建的出口留在 optimizeDeps

`optimizeDeps.include` 强制把某些包提前打进预构建。

```ts
optimizeDeps: {
  include: ['react', 'react-dom', 'react-router-dom', 'antd'],
}
```

这是 `apps/console/login/vite.config.ts` 里真实的数组。其它应用没有这段。预构建报「某依赖被排除」时再给那个应用加，不要各应用配置一起抄。

### 转换 API 的函数名也换了

命令式转换从 `transformWithEsbuild` 换成 `transformWithOxc`。

```ts
import { transformWithOxc } from 'vite';
```

业务配置用不到这行。自己写在 Node 里转换一段代码时，按改名表用 Oxc 那个函数。本仓库的应用脚本没有调用它。

### 持久能力和实验能力分开看

Vite 8 默认开启的是 Rolldown 打包和 Oxc 转换。更灵活的 chunk、模块级持久缓存、Module Federation、full bundle mode 在 Rolldown 那篇里标成还没当作默认。

```ts
build: {
  rolldownOptions: {
    output: { manualChunks: appManualChunks },
  },
}
```

本仓库已经在用的，是 `manualChunks`、文件名模板、`target`、`outDir`。没有在配置里打开联邦或 full bundle mode。

## 看完你应该能

- 把本仓库的 Vite 8 指到表里 **8.0 / 2026** 那一行，并保持 `3 | 2022` 这种旧行只用于读历史。
- 说出 8 之前生产打包是 Rollup、依赖预构建和转译是 esbuild，8 起换成 Rolldown 和 Oxc。
- 把旧字段 `rollupOptions`、`esbuildOptions`、`esbuild`、`transformWithEsbuild` 换成表里的新字段。
- 看到 Vite 5、6、7 的旧配置时，知道 5 是 Rollup 4，6 有多环境，7 才需要 `rolldown-vite`。
- 用 `vite --version` 和 `node -v` 核对表上的版本前提。
- 指出 login 的 `optimizeDeps.include` 是本仓库唯一写了预构建入口的应用配置。
