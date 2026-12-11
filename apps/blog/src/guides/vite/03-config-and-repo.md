# 3. 配置、插件、本仓库

应用怎么被编译，上一篇已经走过。这篇只解决一件事：打开 `vite.config.ts` 时改哪几行。本仓库根上是 `vite: ^8.0.1`，每个应用一份 `apps/*/vite.config.ts`。

## 入门

配置用 `defineConfig`，类型提示会跟着 Vite 8 的字段走。最小的一份：

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
});
```

加上 `@vitejs/plugin-react` 之后，JSX 能转换，组件修改走 Fast Refresh。本仓库的 React 应用就用这个插件。Vue 应用才换 `@vitejs/plugin-vue`。

没有这份文件时，`vite` 仍会按默认规则起服务，但别名、端口、生产子路径都对不上本仓库。新应用直接建 `vite.config.ts`，不要只靠命令行参数堆。

## 初级

一周里真正会改的，就是插件、别名、源码映射、预构建缓存。

**React 插件**

```ts
import react from '@vitejs/plugin-react';

export default { plugins: [react()] };
```

官方插件负责 JSX 和 Fast Refresh。子应用还要再加 `vite-plugin-qiankun`，主应用不要照抄。

**路径别名**

```ts
export default {
  resolve: { alias: { '@': '/src' } },
};
```

`import '@/x'` 会落到 `/src/x`。`@style-config` 也要写成和 tsconfig 同一个目标，只改一边编辑器会报红，或者页面找不到文件。

**出错时对上源码**

```ts
export default {
  build: { sourcemap: true },
};
```

生产构建会多出 map，浏览器栈能对回 TypeScript。排完错可以关掉，避免把源码公开出去。

**依赖还是旧的**

```bash
vite --force
```

这会忽略 `node_modules/.vite` 里的预构建缓存。只改了业务组件时不必加，保存文件就会 HMR。

**最常见的错：** 在 Vite 8 里继续写 `build.rollupOptions`。新代码写 `build.rolldownOptions`。旧键还会兼容一阵，然后弃用。同样，`esbuild: { jsxInject }` 改到 `oxc`，`optimizeDeps.esbuildOptions` 改到 `optimizeDeps.rolldownOptions`。

日志不够时再执行 `vite --debug`，看转换和插件，而不是先把 `manualChunks` 改乱。

从 webpack 迁过来，名词可以这样对：

| webpack | Vite |
| --- | --- |
| 开发也打包 | 开发按 ESM 按需编译 |
| `file-loader` | 源码里 `import` 资源 URL，或把文件放进 `public/` |
| `DefinePlugin` | `define` / `import.meta.env` |
| `devServer.proxy` | `server.proxy` |
| `splitChunks` | `manualChunks`（交给 Rolldown） |

`public/` 里的文件会按原路径拷贝，不经过 `import`。组件里的图片用 `import`，让构建管 hash。不要两套都写同一份文件。

## 中级

本仓库一份能工作的应用配置，控制在 15 行以内：

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'serve' ? '/' : '/main/',
  resolve: { alias: { '@': '/src' } },
  server: {
    port: 9000,
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
}));
```

- `command === 'serve'`：本地开发。`build` 时走生产 `base`。`mode` 是另一维，用来区分 `.env.production` 这类文件。
- `base`：开发是 `/`，生产是 `/main/` 等子路径。写反了，部署后资源 404。
- `alias`：和 tsconfig 对齐，包含 `@style-config`。
- `server.port`：主应用 9000。`server.proxy` 把接口转到本机。主应用反代子应用、配合 qiankun 的细节在 `docs/local-dev-whistle-qiankun.md`。
- `plugins`：React 应用用 `@vitejs/plugin-react`。子应用再加 `vite-plugin-qiankun`，开发和生产才能作为 qiankun 微应用。

`defineConfig` 的回调里还有 `mode`。它决定读哪一份 `.env`。`command` 只区分 `serve` 和 `build`。只改端口和代理时，保持现在这份即可，不必两个参数一起解构。

改完先开开发服务器，确认别名和 `/api`。再跑一次生产构建，看 HTML 里的脚本地址是否带 `/main/`。只看开发服务器，发现不了 `base` 写反。

什么时候用这份形状：新建或改 `apps/*/vite.config.ts` 里的端口、别名、`base`、代理。什么时候别动：拆包已经放在 `apps/main/vite.config.ts`，通过 `@packages/vite-build-utils` 的 `appManualChunks` 写进 `build.rolldownOptions`。不要在每个应用再手写一套 `manualChunks` 盖掉它。`optimizeDeps` 没有报错也别改。qiankun 插件的参数只留在子应用里。

生产文件名和分包如果以后要动，仍然只加 `build.rolldownOptions`，例如把 `react` 和 `react-dom` 放进 `manualChunks`。仓库应用已经接了 `appManualChunks` 时，改那个工具函数，不要两处一起写。

## 高级

自定义插件是 Rollup 那套钩子，外加 Vite 自己的 `configureServer`。业务功能先用现成插件。下面只说明形状，不是仓库里的文件。现在用不上也没关系。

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

`resolveId` 决定 `import` 指向哪个文件，`load` 读取内容，`transform` 改代码。`enforce: 'pre' | 'post'` 把插件放到更前或更后。要在开发服务器上挂中间件，用 `configureServer`，这是 Vite 相对 Rollup 多出来的钩子。

库模式 `build.lib`、服务端 `build.ssr` 也是后面才开的。应用要的是 HTML 和 HMR，不要为了「顺便打个包」打开 `build.lib`。外部依赖、声明文件更常交给 tsup 或 Rollup。

## 看完你应该能

- 新建一份带 `@vitejs/plugin-react` 的 `defineConfig`。
- 把 `@` 配成 `/src`，并对照 tsconfig 检查 `@style-config`。
- 按 `command` 把开发 `base` 设为 `/`、生产设为 `/main/`。
- 在主应用里把端口设为 9000，并配好 `server.proxy`。
- 分清该改 `rolldownOptions`，还是别动已有的 `appManualChunks`。
