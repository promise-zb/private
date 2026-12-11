# 2. 开发与生产

Vite 是本仓库前端应用的开发服务器，也负责打出上线包。开发时浏览器按 ESM 来要文件，源码几乎不合成一个大包；生产才打包。打给别人 `import` 的库用 Rollup 或 tsup，不从这里开始。

## 入门

本地做页面、要热更新时用它。在应用目录启动：

```bash
vite
```

终端给出本地地址。浏览器打开后能看到页面；你保存 `src` 里的文件，通常只更新改过的模块。

一次打开页面，大致是这三步：

1. 浏览器请求 `/src/main.tsx`。Vite 把 TypeScript、JSX 转成浏览器能执行的模块。Vite 8 的转换走 Oxc。这一步不把整个应用打成一个文件。
2. `import` 到的 `react` 来自 `node_modules`。成百上千个小文件会先预构建成少量 ESM，避免瀑布式请求。Vite 2 到 7 用 esbuild，Vite 8 用 Rolldown。
3. 你再改业务文件，只让这个模块失效，走 HMR，整站不用重打。入口文件有语法错误时，才会整页刷新。

预构建结果在 `node_modules/.vite`。第一次启动会扫依赖，之后会快一截。这和你改组件时的 HMR 不是同一层缓存。

打开开发者工具的网络面板，能看到对 `/src/...` 的多次请求。这就是「开发几乎不打包源码」。若只看到一个 `bundle.js`，那是别的工具，不是这条开发链。

## 初级

每天会动的是端口、代理、环境变量、资源前缀。

**端口**

```ts
export default {
  server: { port: 9000 },
};
```

主应用听 9000，方便和子应用、本地反代对上。

**接口**

```ts
export default {
  server: {
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
};
```

页面向同源的 `/api` 发请求，由开发服务器转到本机 3000，浏览器不再为这个接口跨域。

**环境变量**

```ts
const api = import.meta.env.VITE_API_URL;
```

只有 `VITE_` 开头的变量会写进客户端代码，其余 `.env` 留在 Node 侧。

**资源前缀**

```ts
export default {
  base: '/main/',
};
```

生产包里的 JS、CSS 都会从 `/main/` 加载，对应本仓库的子路径部署；本地开发一般是 `/`。

**最常见的错：** 把密钥写成 `VITE_TOKEN`。它会进浏览器能下载的包。密钥留在服务端。构建期要写进前端的公开标记，用 `define` 注入。本仓库的部署标签就是这样放进去的，不走 `VITE_`。

`.env`、`.env.production` 按模式加载。代码里用 `import.meta.env.DEV`、`PROD`、`MODE` 区分环境。配置文件里要读同一套变量时，用 `loadEnv(mode, envDir)`。改了 `.env` 却没生效，先看名字有没有 `VITE_`，再重启一次 `vite`。开发服务器不一定会热替换全部 env。

依赖升级后页面还是旧包：预构建缓存还在。执行 `vite --force` 会丢掉 `node_modules/.vite` 再启动，从而重做依赖预构建。业务源码的 HMR 不需要每次都加它。

## 中级

开发快，是因为源码还是散模块。上线不能把几千个源文件直接交给用户，请求数和重复代码都扛不住。`vite build` 在 `dist/` 生成带内容 hash 的 JS 和 CSS。文件内容变了，hash 就变，长缓存才不会串。

Vite 8 的生产链是 Rolldown，和开发期的预构建是同一套打包语义。Vite 2 到 7 是 Rollup 打包、esbuild 压缩。看旧文章时先对版本，再抄字段。

`base` 写错时的现象很固定：HTML 能打开，网络里 `/assets/index-xxxx.js` 是 404，因为文件实际在 `/main/assets/`。先改 `base`，不要先改业务组件。

包大了以后才拆块。15 行以内的生产配置：

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/main/',
  build: {
    outDir: 'dist',
    rolldownOptions: {
      output: {
        manualChunks: { vendor: ['react', 'react-dom'] },
      },
    },
  },
});
```

- `base`：产物里资源 URL 的前缀。本仓库生产常用 `/main/` 这类子路径。
- `outDir`：输出目录，默认也是 `dist`。
- `rolldownOptions`：交给 Vite 8 的打包器，不是再装一个 Rolldown 应用。
- `manualChunks.vendor`：把 React 放进单独的块。业务变了，用户可以继续用缓存里的 React。

什么时候用这段：要部署到子路径，而且 React 很大、希望长期缓存。什么时候别动：应用还小，拆一块省不下多少；或者 `apps/main/vite.config.ts` 已经用 `@packages/vite-build-utils` 的 `appManualChunks` 统一拆过。再写一份 `manualChunks` 会盖掉仓库的拆法，chunk 名字对不齐。

`build.rolldownOptions.output.manualChunks` 就是在配打包器。插件上的 `transform`、`resolveId` 也来自同一套模型，发生在解析路径和改写模块的时候。需要兼容旧浏览器时再看 `build.target`（例如 `es2015`）。默认能跑就不要改目标。

本地先跑一次 `vite build`，再看 `dist` 里的文件名是否带 hash、HTML 里的地址是否带上 `base`。开发服务器看起来正常，不能代替这一步。

## 高级

库模式和给 Node 的 SSR 包是后面才开的开关。当前做浏览器里的应用，用不上也没关系。

```ts
export default {
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
    },
    rolldownOptions: {
      external: ['react', 'react-dom'],
    },
  },
};
```

`build.lib` 打的是供别人引用的单入口，React 留在包外面。业务站点不要开它，否则就不是「一个应用 + 一个 HTML」了。很多库会改用 tsup 或 tsdown，不一定经过 Vite。

另一件事是 `build.ssr`，指向 Node 入口，例如 `src/entry-server.ts`。产物给服务器执行。本仓库日常就是浏览器这条 `vite` / `vite build`。

插件钩子、自定义中间件放在配置那篇。这里只要记住：开发和生产可以是同一份 `vite.config.ts`，用 `command` 区分 `serve` 和 `build`。

## 看完你应该能

- 执行 `vite`，在网络面板里指出源码模块和依赖预构建不是同一种请求。
- 把端口改成 9000，并把 `/api` 代理到本机接口。
- 用 `VITE_` 把地址传给页面，并确认密钥没有进客户端。
- 执行 `vite build`，在 `dist/` 里核对 hash 和 `base`。
- 判断该不该写 `manualChunks`，还是继续用仓库里的 `appManualChunks`。
