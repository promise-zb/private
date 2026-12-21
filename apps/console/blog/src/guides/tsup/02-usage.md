# 2. 用法与边界

tsup 把「打一个 TypeScript 库」收成一条命令：JS 用 esbuild 转译和压缩，声明文件多数时候用 rollup-plugin-dts 搓到一起。它不负责应用的 HTML 和 HMR。本仓库 `packages/*` 是 workspace 源码，由 Vite 直接解析，没有 tsup 发 npm 的流程。下面的命令和 `tsup.config.ts` 是库项目的写法，不是本仓库已有的脚本。

本仓库应用脚本保持原样：`dev` 是 `vite`，`build` 是 `node ../../../scripts/deploy/emit_deploy_tag_env.mjs && tsc -b && vite build`，`preview` 是 `vite preview`。不要把 `tsup` 加进这些脚本。

## 入门

### 什么时候用这条命令

要发一个入口简单的 cli、工具函数或薄组件库时用它。应用开发用 Vite。已经有很多 Rollup 插件要编排时，手写 Rollup。

```bash
npx tsup src/index.ts --format esm,cjs --dts --clean
```

`dist` 里得到 ESM、CJS 和一份 `.d.ts`，并且先清掉上一次的产物。

### 它替你排好的默认步骤

手写 Rollup 时，resolve、commonjs、typescript、dts、双格式、external 要十几行。

```bash
npx tsup src/index.ts --format esm
```

这条命令用默认值把转译和打包做完。CSS 和 Vue / SFC 还要额外插件，复杂界面库常常到不了「一条命令够用」。

### 跑完先点三个文件

少了声明文件，多半是没加 `--dts`。少了 CJS，多半是 `--format` 里没有 `cjs`。

```text
dist/index.js
dist/index.cjs
dist/index.d.ts
```

三个都在，再改 `package.json` 的指向。入口路径写错时，三个都不会出现。

### 它不启动页面

本仓库看页面仍用 Vite。

```bash
vite
```

tsup 没有端口、没有 `index.html`、没有 HMR。主应用的 9000 和各子应用端口都在 `vite.config.ts` 的 `server.port`，目前子应用是 9001–9007 和 9009。

## 初级

### 两种格式

同一份源码出两份。

```ts
export default { format: ['esm', 'cjs'] };
```

`import` 用 ESM，`require` 用 CJS。只给现代打包器使用的库可以只留 `esm`，但要同时改 `package.json`。

### 声明文件

多出 `.d.ts`，编辑器才能跳到类型。

```ts
export default { dts: true };
```

这一步通常用 rollup-plugin-dts 把声明合并起来，不是在做全量类型检查。

### React 留在外面

库不自带 React，安装这个包的项目自己提供。

```ts
export default { external: ['react', 'react-dom'] };
```

其它 `peerDependencies` 同样加进来。漏了会把一整份 React 打进 `dist`。

### 边改边打

保存入口就重新打包，用来核对 `dist`。

```bash
npx tsup src/index.ts --watch
```

发布前再跑一次不带 `--watch` 的干净构建，并带上 `--clean`。

### 类型检查另跑

JS 转译是 esbuild，快，但不跑 `tsc` 的全量检查。

```bash
npx tsc --noEmit
```

这行只报类型错误，不改 `dist`。跳过它，就可能把类型错误的包发出去。本仓库应用的 `build` 里已经有 `tsc -b`，那是应用自己的类型构建，不是 tsup。

**最常见的错：** 以为 tsup 跑过就等于类型检查通过。发版前还要 `npx tsc --noEmit`。

### package.json 对上产物

`type` 为 `module` 时，`main` 仍指向 CJS，`module` 指向 ESM。

```json
{
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    }
  }
}
```

`exports` 里 `types` 放在 `import` 前面。文件名对不上，打包成功也引用不到。本仓库根 `package.json` 的 `"type": "module"` 是给仓库脚本用的，不是一份库的 exports。

### 本地拿到旧的 dist

使用方还是旧文件时，先看 watch 有没有在跑，以及 `clean` 是不是把声明清掉后命令没跑完。

```bash
npx tsup src/index.ts --format esm,cjs --dts --clean
```

发布目录只保留一次不带 watch 的构建结果。

### 声明失败先不要关 dts

复杂 re-export 让 `dts: true` 失败时，再细化，不要先把类型从包里拿掉。

```ts
export default { dts: { compilerOptions: { skipLibCheck: true } } };
```

仍失败再单独执行 `npx tsc --emitDeclarationOnly`。

## 中级

### 放进仓库的配置

要反复打的库，用 `tsup.config.ts`。

```ts
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  splitting: true,
  sourcemap: true,
  clean: true,
  treeshake: true,
  external: ['react', 'react-dom'],
  target: 'es2022',
});
```

本仓库现在的 `packages/*` 不要加这个文件。它们是源码，Vite 在 workspace 里直接解析。加上这份文件不会让应用的 `vite build` 变快。

### 每个字段做什么

- `entry`：公开入口。先保持一个，多文件再加。
- `format`：ESM 和 CJS。
- `dts`：合并声明。失败再细化，不要在这里塞一整份 tsconfig。
- `splitting`：配合动态 `import()` 拆块。单文件工具库没有动态导入时，可以关掉。
- `clean`：每次先清 `dist`。
- `external`：React 不打进去。
- `target`：esbuild 的语法目标。没有旧环境需求就保持 `es2022`。
- `treeshake`：删掉没用到的导出。入口如果有「只导入就执行」的代码，先确认不会被摇掉再开。
- `sourcemap`：产物旁生成映射。公开发布时想清楚映射里能看到源码结构。

### 多入口

第二个公开文件写进 `entry` 数组，或写成对象。

```ts
export default {
  entry: { index: 'src/index.ts', cli: 'src/cli.ts' },
  format: ['esm', 'cjs'],
  dts: true,
};
```

`package.json` 的 `exports` 要为 `./cli` 再加一条。单入口库不要先拆。

### 输出目录

默认就是 `dist`。要换目录时写 `outDir`。

```ts
export default { outDir: 'dist', clean: true };
```

`clean` 清的是这个目录。不要指到仓库根，也不要指到本仓库应用用的 `dist/blog` 那种站点目录。

### 压缩

发布用的 JS 可以压缩。调试映射时先关掉。

```ts
export default { minify: true, sourcemap: true };
```

esbuild 做压缩。体积不对时先看是不是把 React 打进去了，再开 `minify`。类型错误不会因为压缩而消失。

### 平台

给 Node 跑的 cli 和给浏览器打包器消费的库，目标平台不一样。

```ts
export default { platform: 'node', format: ['esm', 'cjs'] };
```

浏览器里的组件库用 `platform: 'browser'` 或保持默认，并把 `react` 放进 `external`。这和 Vite 的 `build.target: 'es2015'` 不是同一个字段。本仓库应用没有 tsup 的 `platform`。

### 把依赖打进包

默认留在外面的依赖，若这个 cli 希望用户不用再装，用 `noExternal`。

```ts
export default { noExternal: ['some-small-lib'] };
```

React 不要放进 `noExternal`。`external` 和 `noExternal` 列了同一个包时，以你明确想留在外面的那份为准，只留一处。

### 这些场合不用 tsup

- 要开发服务器、HTML、HMR：用 Vite。本仓库就是这样。
- 要完整的 Rollup 插件、输出很特别：手写 Rollup。
- 已经是 Vite 8 的应用：不必再套一层 tsup。生产和预构建是 Rolldown，转换是 Oxc。
- 文档在讲 VoidZero 的新库工具：看 tsdown。本仓库还没有改用它们。

```bash
vite build
```

`banner` 和 `esbuildOptions` 能碰到 esbuild 的底层，但那是下一层的事。这份配置能打出双格式就先把 `exports` 对上。

### splitting 和动态导入

源码里有 `import()` 而且 `splitting: true` 时，会多出 chunk。

```ts
export default { splitting: true, format: ['esm'] };
```

```ts
const part = import('./part');
```

CJS 对拆块的支持比 ESM 差。只发 CJS 的 cli 若没有动态导入，把 `splitting` 关掉。单文件工具库同样关掉。

## 高级

### banner 只写一处

声明合并失败，或要在产物里塞一段固定文本时，再动底层。

```ts
import { defineConfig } from 'tsup';

export default defineConfig({
  banner: { js: '/* my-lib */' },
  dts: { compilerOptions: { skipLibCheck: true } },
});
```

`banner` 写在 tsup 这一层，会加到产物开头。`dts.compilerOptions` 在声明阶段出问题时再填，例如跳过依赖库的类型检查。能用 `dts: true` 就不要抄 `compilerOptions`。

### esbuildOptions 不要和 banner 重复

回调把选项直接交给 esbuild。

```ts
export default defineConfig({
  esbuildOptions(options) {
    options.banner = { js: '/* via esbuild */' };
  },
});
```

顶层 `banner` 和这里的 `options.banner` 两处都写会重复，只留一处。`target`、`sourcemap` 已经有顶层字段时，不要在回调里再设一遍。

### 声明改走 tsc

仍然失败时，声明由 TypeScript 按工程配置发出，转译继续用 tsup。

```bash
npx tsc --emitDeclarationOnly
```

入口文件的 re-export 特别绕时才值得拆开。`.d.ts` 不再经 rollup-plugin-dts 合并。JS 仍由 tsup / esbuild 产出。没有这个症状，就保持中级那份配置。

### watch 和正式构建分开

watch 只用于本地看 `dist`。

```bash
npx tsup src/index.ts --watch
```

发布用一次 `clean` 过的正式构建，再加上 `tsc --noEmit`。不要把 watch 进程的产物直接当发布包。本仓库改应用源码时保存文件即可，Vite 会 HMR，不必开 tsup 的 watch。

### target 和体积

`target` 决定 esbuild 把语法降到哪一档。

```ts
export default { target: 'es2022' };
```

`es2022` 适合现在的 Node 和现代浏览器。没有人在旧浏览器里直接跑这个库时，不要把它改成 `es5`。体积会上去，也解决不了类型问题。本仓库要兼容的浏览器语法写在 Vite 的 `build.target`，各应用都是 `es2015`，那是站点产物，不是库的 tsup 配置。

### treeshake 和副作用

`treeshake: true` 会删掉没用到的导出。

```ts
export default { treeshake: true };
```

库的入口若只为了副作用而 `import './polyfill'`，先确认这段还在产物里，再保持开启。样式被摇掉时，回到 Rollup 那篇的 `sideEffects`，不要只在 tsup 里反复开关。

### sourcemap 发布与否

映射让使用方的栈对回 TypeScript。

```ts
export default { sourcemap: true };
```

映射和 JS 一起发到 npm 时，源码结构也会被看到。内部预发布可以开着。本仓库 Vite 配置目前没有 `build.sourcemap`。两套映射不要当成同一个开关。

### 和本仓库字段的边界

将来某个包真要发 npm，配置留在那个包里。应用配置继续管站点。

```ts
build: {
  outDir: '../../../dist/blog',
  target: 'es2015',
  rolldownOptions: { output: { manualChunks: appManualChunks } },
}
```

`appManualChunks` 把 React 打进站点的 `react-vendor`。库的 `external` 则是不把 React 打进库。方向相反，不要互相复制。`define: deployTagDefine()` 注入的是站点的 `VITE_DEPLOY_TAG`，不是 tsup 的 `banner`。

### 复杂 UI 换回 Rollup

SFC、大量 CSS、或必须编排 `resolveId` / `load` / `transform` 时，用 `rollup.config.mjs`。

```js
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';

export default {
  input: 'src/index.ts',
  external: ['react', 'react-dom'],
  plugins: [resolve(), commonjs()],
};
```

不要把 tsup 撑成第二套构建系统，再去模拟 Vite 的开发服务器。本仓库的开发服务器已经是 Vite 8。

## 看完你应该能

- 用一条命令打出 ESM、CJS、d.ts，并清掉旧的 `dist`。
- 在 `tsup.config.ts` 里打开双格式、sourcemap、`splitting`，并把 React 放进 `external`。
- 让 `package.json` 的 `main`、`module`、`types`、`exports` 指向这三份产物。
- 发版前跑 `tsc --noEmit`，不把 tsup 当成类型检查。
- 说明声明失败时怎么写 `dts.compilerOptions`，以及何时改走 `tsc --emitDeclarationOnly`。
- 说明本仓库的 workspace 包还不用加 tsup，复杂库再回到 Rollup，应用继续 `vite build`。
