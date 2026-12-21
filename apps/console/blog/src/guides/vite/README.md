# Vite

**定位：** 前端开发服务器 + 生产打包的胶水层。开发时用原生 ESM，几乎不打包源码；生产再打包。本仓库是 **Vite ^8**：生产和依赖预构建走 **Rolldown**，转换走 **Oxc**，不再默认 esbuild + Rollup。

五个工具各管一截：Vite 管应用的开发服务器（本仓库也用它做生产打包）。Webpack 是更早的应用打包器。Rollup 打库。Rolldown 是 Rust 写的 Rollup 后继。tsup 是包在打包器上面的库打包命令。细节以这篇和另外四篇开头的定位为准。

官方：[vite.dev](https://vite.dev/)

| | 文档 |
| --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) |
| 2 | [开发与生产](./02-dev-and-build.md) |
| 3 | [配置、插件、本仓库](./03-config-and-repo.md) |

根 `package.json` 里的依赖是 `vite: ^8.0.1`。每个应用一份 `apps/console/*/vite.config.ts`。应用自己的脚本是 `dev`（执行 `vite`）、`build`（先跑 `scripts/deploy/emit_deploy_tag_env.mjs`，再 `tsc -b`，再 `vite build`）、`preview`（`vite preview`）。仓库根的 `pnpm dev` 会先让你选应用，再交给 turbo 跑这些 `dev`。下面的命令都是这几条里已有的，或是 Vite 自己的参数。

## 入门

### 对上版本再改配置

先读时间线。根上的 `vite: ^8.0.1` 对上表里的 **8.0**，新代码写 `rolldownOptions`。

```bash
vite --version
```

打印出 8.x，生产打包和依赖预构建都是 Rolldown，源码转换是 Oxc。

### 启动开发服务器

在应用目录执行已有的 `dev` 脚本，实际就是启动 Vite。

```bash
vite
```

终端给出本地地址。浏览器按模块要源码，页面能打开。

### 入口是 HTML

Vite 从应用目录的 `index.html` 找到 `<script type="module">`，再去加载 `src` 里的入口。

```html
<script type="module" src="/src/main.tsx"></script>
```

开发时这个地址仍是源码路径，浏览器再继续请求它 `import` 的文件。

### 看网络面板确认没打成一个包

打开开发者工具的网络面板，刷新页面。

你会看到多次对 `/src/...` 的请求。这就是开发期的原生 ESM。若只出现一个 `bundle.js`，那是别的工具。

## 初级

### 生产构建

再读[开发与生产](./02-dev-and-build.md)。`vite build` 才把应用打进输出目录。

```bash
vite build
```

本仓库各应用的 `build.outDir` 指向仓库根的 `dist/<应用名>/`，里面是带 hash 的 JS 和 CSS。

### 本地预览产物

应用 `package.json` 里有 `preview`。

```bash
vite preview
```

它用一个静态服务器打开刚才的产物，用来核对 `base` 和文件名，不提供开发期的热更新。

### 环境变量进浏览器

只有 `VITE_` 开头的变量会写进客户端代码。

```ts
const api = import.meta.env.VITE_API_URL;
```

本仓库页面里实际读的是 `import.meta.env.VITE_API_SERVER_BASE`。密钥不要用这个前缀。

### 部署标签走 define

构建期要写进前端的公开标记，用 `define` 注入。

```ts
define: {
  'import.meta.env.VITE_DEPLOY_TAG': JSON.stringify(''),
}
```

本仓库各应用调用 `@packages/vite-build-utils/load_deploy_env` 的 `deployTagDefine()`，把 `VITE_DEPLOY_TAG` 放进去。

### 资源前缀

`base` 决定产物里 JS、CSS 的 URL 前缀。

```ts
export default {
  base: '/blog/',
};
```

子应用的 `base` 开发和生产都是 `/blog/`、`/admin/` 这类子路径。主应用开发是 `/`，生产是 `/main/`。

**最常见的错：** 还按 Vite 7 改 `build.rollupOptions`。本仓库是 8，新代码写 `rolldownOptions`。旧键还会映射一阵，随后弃用。

## 中级

### 打开本仓库的配置

最后读[配置、插件、本仓库](./03-config-and-repo.md)。每个应用都有 `plugins`、`base`、`resolve.alias`、`server`。

```ts
export default {
  base: '/',
  server: { port: 9000 },
};
```

主应用听 9000。子应用端口见 `apps/console/main/src/utils/micro_apps_dev.ts`，目前是 9001–9007 和 9009。

### 别名

`import '@/x'` 要能解析到 `src/x`。

```ts
resolve: {
  alias: { '@': path.resolve(__dirname, 'src') },
}
```

本仓库还把 `@style-config` 指到 `packages/style-config/scss`。`tsconfig.json` 的 `paths` 只有 `@/*`，样式别名只写在 Vite 里。

### 代理只在主应用

页面向同源地址发请求，由开发服务器转发。

```ts
server: {
  proxy: { '/api': 'http://127.0.0.1:3000' },
}
```

主应用真正的 `proxy` 来自 `microAppsDev`：把 `/blog`、`/admin` 等前缀转到对应子应用端口。子应用的配置里没有 `proxy`。

### 拆包已经有一份函数

生产拆包写在 `build.rolldownOptions.output.manualChunks`。

```ts
manualChunks: appManualChunks
```

`appManualChunks` 来自 `@packages/vite-build-utils`。React 相关进 `react-vendor`，其余 `node_modules` 进 `vendor`。每个应用都在用，不要再写一份对象盖掉它。

### 依赖预构建缓存

`node_modules` 里的包会先预构建成少量 ESM，缓存在 `node_modules/.vite`。

```bash
vite --force
```

升级了依赖、页面还是旧模块时加这个参数。只改业务组件时保存文件就会热更新，不必每次都加。

## 高级

### 插件顺序

`plugins` 数组从左到右执行。`enforce: 'pre'` 排到更前，`enforce: 'post'` 排到更后。

```ts
plugins: [react()]
```

主应用始终注册 `@vitejs/plugin-react`。子应用在开发时不放 `react()`，只放 `vite-plugin-qiankun`，并且 `useDevMode: true`；生产构建才把 `react()` 加回去。

### 四个常用钩子

自定义插件沿用 Rollup 的钩子，再加上 Vite 的开发服务器钩子。

```ts
{
  name: 'demo',
  resolveId(id) { return null; },
  load(id) { return null; },
  transform(code, id) { return null; },
  configureServer(server) {},
}
```

`resolveId` 决定 `import` 指向哪，`load` 读内容，`transform` 改代码，`configureServer` 往开发服务器挂中间件。这段是教学形状，本仓库没有这份插件文件。

### 库模式

`build.lib` 打的是供别人 `import` 的包，同时用 `external` 把 React 留在包外。

```ts
build: {
  lib: { entry: 'src/index.ts', formats: ['es'] },
  rolldownOptions: { external: ['react'] },
}
```

本仓库的 `apps/console/*/vite.config.ts` 都没有 `build.lib`。站点要的是 HTML。打库用 Rollup 或 tsup 那两篇。

### SSR 只接到入口

`build.ssr` 指向给 Node 执行的入口，产物给服务器跑。

```ts
build: { ssr: 'src/entry-server.ts' }
```

本仓库没有这个字段。日常就是浏览器这条 `vite` 和 `vite build`。多环境的细节在时间线里 Vite 6 的 Environment API 那一行，现有配置没有去开它。

### 出错时对上源码

生产构建默认可以不带映射文件。

```ts
build: { sourcemap: true }
```

打开后 `dist` 里多出 `.map`，浏览器栈能对回 TypeScript。本仓库现有配置没有写 `sourcemap`。排完错关掉，避免把源码公开出去。

## 看完你应该能

- 按上表顺序读完三篇，并说清本仓库是 Vite 8，打包引擎是 Rolldown，转换是 Oxc。
- 在应用目录执行 `vite`，在网络面板里指出 `/src` 的多次请求。
- 执行 `vite build`，在 `dist/<应用名>/` 里找到带 hash 的产物，并用已有的 `vite preview` 打开。
- 指出 `vite.config.ts` 里端口、`base`、别名、主应用的 `proxy`、`define` 各写在哪。
- 说出 `manualChunks` 已经是 `appManualChunks`，子应用开发期的插件是 qiankun。
- 写得出 `resolveId`、`load`、`transform`、`configureServer` 各做哪一步，并知道本仓库没开 `build.lib` 和 `build.ssr`。
