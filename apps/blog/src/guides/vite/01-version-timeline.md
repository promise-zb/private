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

## 入门

看表先找粗体的 **8.0 / 2026**。本仓库根依赖是 `vite: ^8.0.1`，就落在这一行。1.x 还绑着 Vue，2.0 之后才框架无关。你写 React 应用，对上 2.0 以后即可，不必回去翻 1.x。

```bash
vite --version
```

打印出 8.x，就按最后一行读文档：生产打包和依赖预构建都是 Rolldown，转译是 Oxc。

## 初级

每天改配置时，用 8 相对 7 的改名表，不要混用旧键。

| 7 及以前 | 8 |
| --- | --- |
| `build.rollupOptions` | `build.rolldownOptions`（旧键会兼容一阵） |
| `optimizeDeps.esbuildOptions` | `optimizeDeps.rolldownOptions` |
| `esbuild: { jsxInject }` | `oxc: { ... }` |
| `transformWithEsbuild` | `transformWithOxc` |

新代码写成这样：

```ts
export default {
  build: {
    rolldownOptions: {
      output: { chunkFileNames: 'js/[name]-[hash].js' },
    },
  },
};
```

生产文件名交给 Rolldown。旧键 `rollupOptions` 还会映射一段时间，随后弃用。

```ts
export default {
  optimizeDeps: { rolldownOptions: {} },
};
```

依赖预构建的选项走这个新字段。没有报错就不要往对象里填。

插件钩子尽量保持和 Rollup / Vite 兼容，多数社区插件仍能用。

**最常见的错：** 升级到 8 以后，还按博客改 `build.rollupOptions` 或 `esbuild`。页面也许还能编过，但你改的不是现在这条链。新字段用上表右边那一列。

## 中级

读老项目时，用表把「那一年的 Vite」翻译成「底下是谁在打包」。

| 你在表里看到 | 配置上意味着 |
| --- | --- |
| **5.0**（2023-11） | 生产打包是 Rollup 4，Node 要 18+ |
| 6（2024-11） | 有 Environment API，能区分 client、ssr、自定义环境 |
| 7（2025） | 仍是过渡版，要用 Rolldown 得另装 `rolldown-vite` |
| **8.0**（2026） | 默认就是 Rolldown，不必再装预览包 |

本仓库各应用的 `apps/*/vite.config.ts` 按 8 写。6 的多环境、7 的 `rolldown-vite` 都不要搬进现有配置。Node 低于 18 时，先升级 Node，Vite 5 起就有这条线。

```bash
node -v
```

版本号大于等于 18，才和表里 5.0 之后的行匹配。

配套包也按这个前提用，不必为了「对齐旧 Vite」换掉：

| 包 | 说明 |
| --- | --- |
| `@vitejs/plugin-react` | Babel 或 oxc/swc 做 Fast Refresh；本仓库在用 |
| `@vitejs/plugin-vue` | Vue 3 SFC |
| `vite-plugin-qiankun` | 本仓库子应用 |
| Vitest | 测试，配置可与 Vite 共享 |

什么时候对照这张表改配置：从 7 或更早的示例迁到本仓库，或依赖声明不是 `^8`。什么时候别动：应用已经是 Vite 8，插件也能热更新，就不要为了表里的 6、7 去改 `plugins`。

## 高级

只有在做工具链迁移、或插件在 8 上行为变了时，才需要往下看。现在业务配置能跑，用不上也没关系。

Vite 7 那一行的 `rolldown-vite` 是预演包。已经在 8 上，就继续用正式的 `vite`，不要两个一起装。

```ts
export default {
  optimizeDeps: {
    rolldownOptions: {},
  },
};
```

这是依赖预构建的出口，对应改名表里的 `optimizeDeps.rolldownOptions`。预构建没有报错就留空，甚至整段都别写。社区插件若失败，先看它是不是依赖了 Rollup 的内部实现，而不是先降回 Vite 7。

## 看完你应该能

- 把本仓库的 Vite 8 指到表里 **8.0 / 2026** 那一行。
- 说出 8 之前生产打包是 Rollup、依赖预构建是 esbuild，8 起换成 Rolldown 和 Oxc。
- 把旧字段 `rollupOptions`、`esbuild` 换成表里的新字段。
- 看到 Vite 5、6、7 的旧配置时，知道哪些是历史能力，不往本仓库里抄。
- 用 `vite --version` 和 `node -v` 核对表上的版本前提。
