# 2. 开发与生产

Vite 是本仓库前端应用的开发服务器，也负责打出上线包。开发时浏览器按 ESM 来要文件，源码几乎不合成一个大包；生产才打包。打给别人 `import` 的库用 Rollup 或 tsup，不从这里开始。

应用脚本：`dev` 执行 `vite`，`build` 先执行 `node ../../../scripts/deploy/emit_deploy_tag_env.mjs`，再 `tsc -b`，再 `vite build`，`preview` 执行 `vite preview`。仓库根的 `pnpm dev` 只是让你选应用，然后 turbo 去跑对应的 `dev`。

## 入门

### 启动

本地做页面、要热更新时，在应用目录启动。

```bash
vite
```

终端给出本地地址。主应用是 9000。保存 `src` 里的文件，通常只更新改过的模块。

### 浏览器先要入口模块

一次打开页面，浏览器请求 `/src/main.tsx`。Vite 把 TypeScript、JSX 转成浏览器能执行的模块。

```html
<script type="module" src="/src/main.tsx"></script>
```

Vite 8 的转换走 Oxc。这一步不把整个应用打成一个文件。

### 依赖先预构建

`import` 到的 `react` 来自 `node_modules`。成百上千个小文件会先预构建成少量 ESM，避免瀑布式请求。

```bash
vite
```

Vite 2 到 7 用 esbuild 做这件事，Vite 8 用 Rolldown。结果在 `node_modules/.vite`。第一次启动会扫依赖，之后会快一截。

### 热更新只失效改过的模块

你再改业务文件，只让这个模块失效，走 HMR，整站不用重打。

```bash
vite
```

入口文件有语法错误时，才会整页刷新。预构建缓存和这次热更新不是同一层。

### 用网络面板认开发链

打开开发者工具的网络面板，能看到对 `/src/...` 的多次请求。

```text
/src/main.tsx
/src/App.tsx
```

这就是「开发几乎不打包源码」。若只看到一个 `bundle.js`，那是别的工具。

## 初级

### 端口

主应用听 9000，方便和子应用、本地反代对上。

```ts
export default {
  server: { port: 9000, host: true },
};
```

`host: true` 让局域网也能访问。本仓库每个应用都写了 `host: true`。端口对照：main 9000，agent 9001，blog 9002，admin 9003，skill 9004，resume 9005，utils 9006，login 9007，poetry 9009。

### 跨域头

子应用要被主应用的页面拉进来，开发服务器要允许跨域。

```ts
server: {
  cors: true,
  headers: { 'Access-Control-Allow-Origin': '*' },
}
```

各应用都写了 `cors` 和这一条响应头。这是给开发服务器的，不写进生产产物。

### 接口代理的形状

页面向同源的 `/api` 发请求，由开发服务器转到别的端口，浏览器不再为这个接口跨域。

```ts
export default {
  server: {
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
};
```

这是代理字段的形状。本仓库主应用的 `proxy` 不是 `/api`，而是 `microAppsDev` 里每个子应用的 `activeRule`，目标是 `http://127.0.0.1:` 加那个应用的端口。子应用配置里没有 `proxy`。

### 主应用刷新子路径仍回主页面

浏览器在 `/blog` 这类地址整页刷新时，主应用要拿到自己的 `index.html`，qiankun 才会挂上。

```ts
proxy: {
  '/blog': {
    target: 'http://127.0.0.1:9002',
    changeOrigin: true,
    ws: true,
  },
}
```

`apps/console/main/vite.config.ts` 在此之上还有 `bypass`：HTML 导航返回 `/index.html`，子应用自己的模块请求仍转到子端口。热更新的 websocket 也要跟着走，所以有 `ws: true`。

### 环境变量

只有 `VITE_` 开头的变量会写进客户端代码，其余留在 Node 侧。

```ts
const api = import.meta.env.VITE_API_SERVER_BASE;
```

login、admin、main、utils 的请求基址读的就是 `VITE_API_SERVER_BASE`。`apps/console/blog/.env.example` 和 `apps/console/utils/.env.example` 里有这个名字的说明。密钥不要用 `VITE_` 前缀。

### 内置的模式标记

代码里用 Vite 注入的布尔值和模式名区分环境。

```ts
if (import.meta.env.DEV) {
  console.log(import.meta.env.MODE);
}
```

`DEV`、`PROD`、`MODE` 不用自己在 `.env` 里声明。`import.meta.env.BASE_URL` 等于配置里的 `base`。resume 下载公开文件时读了 `BASE_URL`。

### 配置文件里读 env

配置文件执行在 Node 里，读同一套变量用 `loadEnv`。

```ts
export default defineConfig((config) => {
  const env = loadEnv(config.mode, process.cwd(), '');
  const isDev = env.NODE_ENV === 'development';
  return { base: isDev ? '/' : '/main/' };
});
```

第三个参数 `''` 表示不按 `VITE_` 过滤。本仓库用它读 `NODE_ENV`，好决定主应用的 `base`，以及子应用开发时要不要注册 `react()`。改了 `.env` 却没生效，先看名字有没有 `VITE_`，再重启一次 `vite`。

### 部署标签

构建期要写进前端的公开标记，用 `define` 注入，不走「再声明一个密钥变量」。

```ts
define: deployTagDefine()
```

`deployTagDefine()` 把 `import.meta.env.VITE_DEPLOY_TAG` 设成字符串。`loadDeployEnv` 会在配置加载前读 `configs/.env.deploy.local` 里以 `VITE_` 开头的行。应用 `build` 脚本会先跑 `emit_deploy_tag_env.mjs`。`define` 的值会出现在浏览器能下载的包里，密钥不要放这里。

**最常见的错：** 把密钥写成 `VITE_TOKEN`。它会进浏览器能下载的包。密钥留在服务端。

### 资源前缀

生产包里的 JS、CSS 都会从 `base` 加载。

```ts
export default {
  base: '/main/',
};
```

子应用的 `base` 固定为 `/agent/`、`/blog/`、`/admin/`、`/skill/`、`/resume/`、`/utils/`、`/login/`、`/poetry/`。主应用用上面的回调：开发 `/`，生产 `/main/`。

### 清预构建缓存

依赖升级后页面还是旧包，是预构建缓存还在。

```bash
vite --force
```

这会丢掉 `node_modules/.vite` 再启动。业务源码的 HMR 不需要每次都加它。

## 中级

### 为什么生产要打包

开发快，是因为源码还是散模块。上线不能把几千个源文件直接交给用户。

```bash
vite build
```

`vite build` 生成带内容 hash 的 JS 和 CSS。文件内容变了，hash 就变，长缓存才不会串。本仓库输出不在应用目录的 `dist/`，而在仓库根的 `dist/<应用名>/`。

### 8 的生产链

Vite 8 的生产链是 Rolldown，和开发期的预构建是同一套打包语义。

```ts
build: { rolldownOptions: { output: {} } }
```

Vite 2 到 7 是 Rollup 打包、esbuild 压缩。看旧文章时先对版本，再抄字段。本仓库没有 `build.rollupOptions`。

### base 写错时长什么样

`base` 写错时，HTML 能打开，网络里脚本却是 404。

```text
请求 /assets/index-xxxx.js
实际文件在 /blog/ 下面
```

先改 `base`，不要先改业务组件。子应用开发和生产都用子路径，本地经主应用 9000 访问时，地址也带 `/blog/` 这类前缀。

### 输出目录

`outDir` 决定产物放哪。

```ts
build: { outDir: '../../../dist/blog' }
```

blog 写成 `../../../dist/blog`，main 写成 `../../../dist/main`，其余应用同样落到 `dist/<应用名>`。默认的 `dist` 会被这行盖掉。

### 语法目标

`build.target` 决定产物语法降到哪一档。

```ts
build: { target: 'es2015' }
```

各应用都写了 `es2015`。要兼容的浏览器更老时再改这一行。默认能跑时，新项目可以不写；本仓库已经写了，改它会影响所有产物的语法。

### 源码映射

排生产构建的栈时打开映射。

```ts
build: { sourcemap: true }
```

本仓库的应用配置没有 `sourcemap`。临时打开后，产物旁边会有 `.map`。排完关掉。

### 文件名模板

Rolldown 的 `output` 决定入口、异步块、静态资源的路径。

```ts
rolldownOptions: {
  output: {
    assetFileNames: '[ext]/[name]-[hash].[ext]',
    chunkFileNames: 'js/[name]-[hash].js',
    entryFileNames: 'jse/index-[name]-[hash].js',
    manualChunks: appManualChunks,
  },
}
```

这四行在每个 `apps/console/*/vite.config.ts` 里都有。入口进 `jse/`，异步块进 `js/`，css 和图片按扩展名分目录。hash 来自内容。

### 拆包函数

包大了以后才拆块。本仓库已经拆过。

```js
export function appManualChunks(id) {
  if (!id.includes('node_modules')) return;
  if (/\/node_modules\/react\//.test(id)) return 'react-vendor';
  return 'vendor';
}
```

真实函数在 `packages/vite-build-utils/manual_chunks.mjs`：`react`、`react-dom`、`scheduler` 进 `react-vendor`，其余依赖进 `vendor`。业务源码返回 `undefined`，留给动态 `import()` 自己拆。不要在应用里再写一个对象盖掉这个函数。

### 体积警告只是警告

`chunkSizeWarningLimit` 提高的是警告阈值，不改变打出来的文件。

```ts
build: { chunkSizeWarningLimit: 900 }
```

main、blog、agent 是 900。其余子应用是 1600。包仍然大时，去改 `appManualChunks` 或路由上的动态 `import()`，不要只把数字调高。

### 旧键 rollupOptions 的概念

Vite 7 及以前，生产打包选项写在 `build.rollupOptions`，原样交给 Rollup。

```ts
build: { rolldownOptions: { output: { chunkFileNames: 'js/[name]-[hash].js' } } }
```

8 起同一类选项写 `rolldownOptions`。字段名字仍接近 Rollup：`output`、`manualChunks`、`external`。本仓库用的是新键。

### 本地核对产物

开发服务器看起来正常，不能代替看一次生产文件名。

```bash
vite build
vite preview
```

看 `dist/<应用名>` 里入口是否在 `jse/`，HTML 里的地址是否带上该应用的 `base`。`preview` 是应用里已有的脚本。

## 高级

### CSS 和 SCSS

组件里直接 `import` 样式，Vite 会编译并在生产抽出 CSS 文件。

```ts
import './index.scss';
```

本仓库样式是 scss，`package.json` 的 peer 里有 `sass`。`@use '@style-config/variables'` 能解析，是因为别名指到 `packages/style-config/scss`。配置里没有 `css` 字段，用的是 Vite 对 scss 的默认处理。

### PostCSS

Vite 发现项目里有 `postcss.config.js` 时，会在 CSS 管线里跑里面的插件。

```js
export default {
  plugins: {
    autoprefixer: {},
  },
};
```

本仓库没有 `postcss.config.js`，也没有在 `css.postcss` 里写插件。要加前缀或别的 CSS 变换时，再加这个文件。没有这份文件时，scss 仍然会编译。

### CSS Modules 和预处理器选项

文件名写成 `*.module.scss` 时，导入得到类名对象。全局变量可以在预处理器选项里注入。

```ts
css: {
  devSourcemap: true,
  preprocessorOptions: {
    scss: { additionalData: '' },
  },
}
```

本仓库没有这段。类名靠 scss 自己的 `@use`。开发期要对上样式行号时，再打开 `css.devSourcemap`。

### 静态资源

`public/` 里的文件按原路径拷贝，不经过 `import`，文件名不加 hash。

```text
apps/console/blog/public/favicon.ico
apps/console/resume/public/xx.pdf
```

组件里的图片用 `import`，构建会给 URL 加 hash。`import img from './a.png'` 得到处理后的地址。同一份文件不要既放 `public/` 又在源码里 `import`。

### 资源查询

在 import 后面加查询，可以只要 URL、只要字符串，或当成静态资源 URL。

```ts
import raw from './note.txt?raw';
import href from './a.png?url';
```

本仓库页面主要走 scss 和 `public/`。需要把一段文本打进 JS 时再用 `?raw`。查询写在源码里，不写进 `vite.config.ts`。

### 库模式

`build.lib` 打的是单入口库，HTML 应用的多 chunk 规则不再按站点来。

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

React 留在包外面。本仓库业务站点没有开 `build.lib`。很多库会改用 tsup 或手写 Rollup。

### 插件顺序

同一钩子按 `plugins` 数组顺序执行。`enforce` 把插件插到官方插件之前或之后。

```ts
plugins: [
  { name: 'pre', enforce: 'pre', transform(code) { return code; } },
  react(),
]
```

主应用的数组是 `[react()]`。子应用开发时是 `[qiankun('blog', { useDevMode: true })]` 这种，生产构建才把 `react()` 放在 qiankun 前面。名字以各应用配置里的 qiankun 第一个参数为准。

### 钩子各做一步

`resolveId` 把 `import` 的字符串收成文件 id，`load` 读出源码，`transform` 改代码，`configureServer` 在开发服务器上挂中间件。

```ts
export function demoPlugin() {
  return {
    name: 'demo',
    resolveId(id: string) {
      if (id === 'virtual:demo') return '\0virtual:demo';
      return null;
    },
    load(id: string) {
      if (id === '\0virtual:demo') return 'export const n = 1';
      return null;
    },
    transform(code: string, id: string) {
      if (!id.includes('/src/')) return null;
      return code;
    },
    configureServer() {},
  };
}
```

返回 `null` 表示这一钩子不处理，交给后面的插件。这段不是本仓库的文件。业务功能先用 `@vitejs/plugin-react` 和 `vite-plugin-qiankun`。

### SSR 接到服务器入口

`build.ssr` 指向 Node 入口，产物给服务器执行，用来做服务端渲染或预渲染。

```ts
export default {
  build: { ssr: 'src/entry-server.ts' },
};
```

客户端仍用原来的 `vite build`。两套产物不要混进同一个 `outDir` 还当成浏览器包去部署。本仓库日常没有 `entry-server`，配置里也没有 `ssr`。Vite 6 的 Environment API 能把 client 和 ssr 分成两个环境，本仓库没有使用那个字段。

### 同一份配置区分 serve 和 build

开发和生产可以是同一份 `vite.config.ts`。`command` 是 `serve` 或 `build`，`mode` 决定读哪一份 `.env`。

```ts
export default defineConfig(({ command, mode }) => {
  return { base: command === 'serve' ? '/' : '/main/' };
});
```

本仓库回调解构的是 `mode`，再用 `loadEnv` 看 `NODE_ENV`。主应用的 `base` 因此在开发是 `/`、生产是 `/main/`。子应用的 `base` 不随 `command` 变化。

## 看完你应该能

- 执行 `vite`，在网络面板里指出源码模块和 `node_modules/.vite` 里的预构建不是同一种缓存。
- 把主应用端口对上 9000，并说明 `server.proxy` 只写在主应用，用来把子路径转到各子应用端口，目前包括 9001–9007 和 9009。
- 用 `VITE_API_SERVER_BASE` 把地址传给页面，并用 `deployTagDefine()` 注入部署标签，确认密钥没有进客户端。
- 执行 `vite build`，在 `dist/<应用名>/` 里核对 `jse/`、`js/`、hash 和 `base`。
- 说明 `target: 'es2015'`、`outDir`、文件名模板、`appManualChunks` 是配置里真有的，`sourcemap` 和 `postcss.config.js` 目前没有。
- 写得出库模式、四个插件钩子，以及 `build.ssr` 指向服务器入口这一件事。
