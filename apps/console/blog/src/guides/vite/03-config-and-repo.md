# 3. 配置、插件、本仓库

应用怎么被编译，上一篇已经走过。这篇只解决一件事：打开 `apps/console/*/vite.config.ts` 时改哪几行。本仓库根上是 `vite: ^8.0.1`，每个应用一份配置。

各 `apps/console/*/vite.config.ts` 的共同字段：`defineConfig` 回调、`loadEnv`、`loadDeployEnv`、`define: deployTagDefine()`、`resolve.alias`、`build.outDir`、`build.target`、`build.chunkSizeWarningLimit`、`build.rolldownOptions.output` 里的三个文件名加 `manualChunks: appManualChunks`、`server.host`、`server.port`、`server.cors`、`server.headers`。主应用另有按环境切换的 `base` 和 `server.proxy`。子应用另有固定 `base` 和 `vite-plugin-qiankun`。login 另有 `optimizeDeps.include` 和 `resolve.dedupe`。

## 入门

### defineConfig

配置用 `defineConfig`，类型提示会跟着 Vite 8 的字段走。

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
});
```

加上 `@vitejs/plugin-react` 之后，JSX 能转换，组件修改走 Fast Refresh。本仓库主应用就是这个插件常开。Vue 应用才换 `@vitejs/plugin-vue`，这里没有。

### 回调比对象更接近仓库

仓库的配置是函数，好按模式读环境变量。

```ts
export default defineConfig((config) => {
  const { mode } = config;
  const env = loadEnv(mode, process.cwd(), '');
  return { plugins: [react()] };
});
```

`mode` 决定 `.env.[mode]`。`command` 才区分 `serve` 和 `build`。本仓库用 `env.NODE_ENV === 'development'` 判断是不是开发。

### 没有配置文件时缺什么

没有 `vite.config.ts` 时，`vite` 仍会按默认规则起服务。

```bash
vite
```

别名、端口、生产子路径都会对不上本仓库。新应用直接建 `vite.config.ts`。根上的 `pnpm micro-app:create` 会按现有模板生成子应用，那是仓库里已有的脚本。

### 类型提示

配置文件顶部可以标上 Vite 的配置类型。

```ts
/** @type {import('vite').UserConfig} */
export default defineConfig((config) => {
  return {};
});
```

`apps/console/main/vite.config.ts` 写了这行注释。其它应用靠 `defineConfig` 的返回值推断。

## 初级

### React 插件何时注册

官方插件负责 JSX 和 Fast Refresh。

```ts
plugins: [react()]
```

主应用的 `plugins` 始终是 `[react()]`。子应用写成 `...(isDev ? [] : [react()])`，再接上 qiankun。开发期的 JSX 转换交给 qiankun 的 `useDevMode`，生产构建才把 `react()` 加回来。

### qiankun 插件

子应用要作为微应用被主应用拉起来。

```ts
import qiankun from 'vite-plugin-qiankun';

plugins: [
  qiankun('blog', { useDevMode: true }),
]
```

第一个参数是应用名，和 `microAppsDev` 里的 `name` 一致。主应用不要注册这个插件。主应用用 `qiankun` 这个运行时库去 `registerMicroApps`，那是 `apps/console/main/src/utils/qiankun.ts`，不是 Vite 插件。

### 路径别名

`import '@/x'` 会落到该应用的 `src/x`。

```ts
resolve: {
  alias: {
    '@': path.resolve(__dirname, 'src'),
    '@style-config': path.resolve(__dirname, '../../packages/style-config/scss'),
  },
}
```

各应用都是这两条。`tsconfig.json` 的 `paths` 只有 `"@/*": ["./src/*"]`。`@style-config` 只给 scss 的 `@use` 用，不在 tsconfig 里。只改一边时，要么编辑器报红，要么页面找不到样式。

### login 的 dedupe

同一份 React 被解析到两份时，钩子会报错。

```ts
resolve: {
  dedupe: ['react', 'react-dom'],
}
```

只有 `apps/console/login/vite.config.ts` 写了 `dedupe`。其它应用没有两份 React 的症状时，不要把这行复制过去。

### 出错时对上源码

生产构建会多出 map，浏览器栈能对回 TypeScript。

```ts
export default {
  build: { sourcemap: true },
};
```

本仓库现有配置没有这行。排完错删掉，避免把源码公开出去。

### 依赖还是旧的

这会忽略 `node_modules/.vite` 里的预构建缓存。

```bash
vite --force
```

只改了业务组件时不必加，保存文件就会 HMR。login 另外用 `optimizeDeps.include` 把 `react`、`react-dom`、`react-router-dom`、`antd` 提前放进预构建。

### 日志

转换和插件的日志用 Vite 自带的调试开关。

```bash
vite --debug
```

先看这条输出，再决定要不要改 `manualChunks`。这是 Vite 的参数，不是 `package.json` 里的新脚本。

**最常见的错：** 在 Vite 8 里继续写 `build.rollupOptions`。新代码写 `build.rolldownOptions`。旧键还会兼容一阵，然后弃用。同样，`esbuild: { jsxInject }` 改到 `oxc`，`optimizeDeps.esbuildOptions` 改到 `optimizeDeps.rolldownOptions`。

### 和 webpack 名词对一下

从 webpack 迁过来，配置名词可以这样对。

| webpack | Vite |
| --- | --- |
| 开发也打包 | 开发按 ESM 按需编译 |
| `file-loader` | 源码里 `import` 资源 URL，或把文件放进 `public/` |
| `DefinePlugin` | `define` / `import.meta.env` |
| `devServer.proxy` | `server.proxy` |
| `splitChunks` | `manualChunks`（交给 Rolldown） |

本仓库没有 webpack 配置。对照表用来读老项目，不要在 `apps/` 里再放一份 `webpack.config.js`。

### public 目录

`public/` 里的文件会按原路径拷贝，不经过 `import`。

```text
apps/console/main/public/favicon.ico
apps/console/resume/public/xx.pdf
```

组件里的图片用 `import`，让构建管 hash。不要两套都写同一份文件。resume 的公开 pdf 放在 `public/`，页面用 `import.meta.env.BASE_URL` 拼地址。

## 中级

### 主应用的 base 和端口

一份能工作的主应用形状，把开发前缀和生产前缀分开。

```ts
export default defineConfig((config) => {
  const env = loadEnv(config.mode, process.cwd(), '');
  const isDev = env.NODE_ENV === 'development';
  return {
    plugins: [react()],
    base: isDev ? '/' : '/main/',
    server: { port: 9000, host: true, cors: true },
  };
});
```

`base` 写反了，部署后资源 404。子应用不要抄「开发用 `/`」：它们的 `base` 一直是自己的子路径，开发时经 main:9000 的代理访问。

### 子应用的 base

blog 的前缀开发和生产相同。

```ts
base: '/blog/'
server: { port: 9002, host: true, cors: true }
```

agent `/agent/` 9001，blog `/blog/` 9002，admin `/admin/` 9003，skill `/skill/` 9004，resume `/resume/` 9005，utils `/utils/` 9006，login `/login/` 9007，poetry `/poetry/` 9009。这些字符串和 `microAppsDev` 的 `prodBase`、`port` 一致。

### 别名要和 tsconfig 一起看

改 `@` 时两处一起改。

```json
{ "compilerOptions": { "paths": { "@/*": ["./src/*"] } } }
```

Vite 里是绝对路径 `path.resolve(__dirname, 'src')`，tsconfig 里是相对 `./src/*`。`@style-config` 只维护 Vite 那条，指向 `../../packages/style-config/scss`。

### 生产文件名和分包

拆包已经放在工具函数里。

```ts
import { appManualChunks } from '@packages/vite-build-utils';

build: {
  outDir: '../../../dist/main',
  chunkSizeWarningLimit: 900,
  target: 'es2015',
  rolldownOptions: {
    output: {
      assetFileNames: '[ext]/[name]-[hash].[ext]',
      chunkFileNames: 'js/[name]-[hash].js',
      entryFileNames: 'jse/index-[name]-[hash].js',
      manualChunks: appManualChunks,
    },
  },
}
```

要改分包规则时，改 `packages/vite-build-utils/manual_chunks.mjs`，不要在每个应用再手写一套对象。`optimizeDeps` 只在 login 出现过，没有报错不要加到别的应用。

### define 注入部署标签

每个应用在读配置前调用 `loadDeployEnv(monorepoRoot)`。

```ts
import { deployTagDefine, loadDeployEnv } from '@packages/vite-build-utils/load_deploy_env';

loadDeployEnv(path.resolve(__dirname, '../../..'));

define: deployTagDefine()
```

它只把 `import.meta.env.VITE_DEPLOY_TAG` 写进 `define`。页面入口用 `@packages/vite-build-utils/logDeployTag` 打印这个标签。密钥不要放进 `define`。

### 改完怎么验

先开开发服务器，确认别名和页面。再跑一次该应用已有的 `build`。

```bash
vite
vite build
```

看 HTML 里的脚本地址是否带该应用的 `base`，入口文件是否在 `jse/`。只看开发服务器，发现不了 `base` 写反。根上的 `pnpm build` 会清掉整个 `dist` 再 turbo 跑全部应用的 `build`，改一个应用时在那个目录跑即可。

### 样式管线

scss 由 Vite 调用 `sass` 编译，别名在 `resolve.alias`。

```scss
@use '@style-config/variables' as *;
```

本仓库没有 `css.modules`、没有 `css.preprocessorOptions`、没有 `postcss.config.js`。要给所有 scss 注入一行变量时，再写 `css.preprocessorOptions.scss.additionalData`。要跑 Autoprefixer 时，再加 PostCSS 配置文件。

### 静态资源和产物目录

`build.assetsDir` 可以改默认的 `assets` 目录名。本仓库改的是 Rolldown 的三个文件名模板，所以 css 会按 `assetFileNames` 进以扩展名命名的目录。

```ts
assetFileNames: '[ext]/[name]-[hash].[ext]'
```

`public/` 的文件不走这个模板，拷贝后仍叫原来的名字。favicon 因此还是 `favicon.ico`。

## 高级

### enforce 和数组顺序

自定义插件是 Rollup 那套钩子，外加 Vite 自己的 `configureServer`。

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

`enforce: 'pre'` 在普通插件之前，`post` 在之后。不写 `enforce` 时，按 `plugins` 数组里的位置执行。子应用生产构建把 `react()` 放在 qiankun 前面，就是在用数组顺序。这段 `stripDebugger` 不是仓库里的文件。

### resolveId

`resolveId` 决定裸导入或虚拟模块指向哪个 id。返回 `null` 表示留给后面的插件和默认解析。

```ts
resolveId(source: string) {
  if (source === 'virtual:demo') return '\0virtual:demo';
  return null;
}
```

本仓库的 `@` 和 `@style-config` 用 `resolve.alias` 完成，没有手写 `resolveId`。别名能表达的路径，不必再写插件。

### load

`load` 按 id 返回模块源码。虚拟模块通常在这里给出一段 JS。

```ts
load(id: string) {
  if (id === '\0virtual:demo') return 'export const ready = true';
  return null;
}
```

读磁盘上的真实文件时返回 `null`，让 Vite 自己读。不要在 `load` 里重读所有 `src` 文件。

### transform

`transform` 拿到已经加载的代码，可以改写再返回字符串。

```ts
transform(code: string, id: string) {
  if (!id.endsWith('.ts')) return null;
  return code;
}
```

JSX 的转换已经由 Oxc 和 `@vitejs/plugin-react` 做完。自己的 `transform` 只处理它们不管的文本。返回 `null` 表示不改。

### configureServer

要在开发服务器上挂中间件，用 `configureServer`。这是 Vite 相对 Rollup 多出来的钩子。

```ts
configureServer(server) {
  server.middlewares.use((req, res, next) => {
    next();
  });
}
```

主应用的子路径转发写在 `server.proxy`，包括 `changeOrigin`、`ws` 和 `bypass`。能用 `proxy` 写完的规则，不必再挂中间件。`configureServer` 只在 `vite` 开发时运行，`vite build` 不会走到这里。

### 库模式不要开在站点上

应用要的是 HTML 和 HMR。`build.lib` 会按库的入口输出，不再是「一个应用 + 一个 index.html」。

```ts
build: {
  lib: { entry: 'src/index.ts', formats: ['es', 'cjs'] },
  rolldownOptions: { external: ['react', 'react-dom'] },
}
```

本仓库各应用配置都没有 `lib`。外部依赖和声明文件交给 Rollup 或 tsup 那两篇。若将来某个 `packages/*` 要发 npm，再单开库配置，不要改 `apps/console/*/vite.config.ts` 的 `build`。

### SSR 的配置点

`build.ssr` 是一个入口路径，Vite 为它打一份在 Node 里执行的包。

```ts
build: {
  ssr: 'src/entry-server.ts',
  outDir: 'dist/server',
}
```

浏览器包和服务器包的 `outDir` 要分开。本仓库没有服务器入口，也没有这个字段。开发时如果真要跑 SSR，开发服务器还有 `server.middlewareMode`，那是把 Vite 嵌进自己的 HTTP 服务。现有应用把端口开在 `server.port`，用的是 Vite 自己的服务器。

### 插件坏了先对钩子

8 上插件失败，常见原因是它依赖 Rollup 的内部对象，或仍在调用 `transformWithEsbuild`。

```ts
optimizeDeps: { rolldownOptions: {} }
```

先对时间线那篇的改名表，再看插件的 `resolveId`、`load`、`transform` 是否只使用公开参数。本仓库正在用的 `@vitejs/plugin-react` 和 `vite-plugin-qiankun` 保持现有版本即可。不要为了试插件把 `vite` 降到 7。

## 看完你应该能

- 新建一份带 `@vitejs/plugin-react` 的 `defineConfig`，并说出主应用和子应用注册它的时机不一样。
- 把 `@` 配成 `src`，把 `@style-config` 配成 `packages/style-config/scss`，并对照 tsconfig 里只有 `@/*`。
- 按应用说出端口和 `base`，并指出 `server.proxy` 只在主应用。
- 在 `build.rolldownOptions.output` 里找到三个文件名模板和 `appManualChunks`。
- 分清该改 `manual_chunks.mjs`，还是别动已有的调用。
- 写出 `resolveId`、`load`、`transform`、`configureServer` 的返回值约定，并确认仓库没有 `build.lib` 和 `build.ssr`。
