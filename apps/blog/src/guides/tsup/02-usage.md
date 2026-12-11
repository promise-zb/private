# 2. 用法与边界

tsup 把「打一个 TypeScript 库」收成一条命令：JS 用 esbuild 转译和压缩，声明文件多数时候用 rollup-plugin-dts 搓到一起。它不负责应用的 HTML 和 HMR。本仓库 `packages/*` 是 workspace 源码，由 Vite 直接解析，没有 tsup 发 npm 的流程。下面的命令和 `tsup.config.ts` 是库项目的写法，不是本仓库已有的脚本。

## 入门

要发一个入口简单的 cli、工具函数或薄组件库时用它。应用开发用 Vite。已经有很多 Rollup 插件要编排时，手写 Rollup。

```bash
npx tsup src/index.ts --format esm,cjs --dts --clean
```

`dist` 里得到 ESM、CJS 和一份 `.d.ts`，并且先清掉上一次的产物。

手写 Rollup 时，resolve、commonjs、typescript、dts、双格式、external 要十几行。这条命令用默认值把它们做完。CSS 和 Vue / SFC 还要额外插件，复杂界面库常常到不了「一条命令够用」。

跑完先看三个文件在不在：`dist/index.js`、`dist/index.cjs`、`dist/index.d.ts`。少了声明文件，多半是没加 `--dts`。少了 CJS，多半是 `--format` 里没有 `cjs`。

## 初级

每天会改的是双格式、声明、外部依赖、以及边改边看的 watch。

**两种格式**

```ts
export default { format: ['esm', 'cjs'] };
```

同一份源码出两份：`import` 用 ESM，`require` 用 CJS。

**声明文件**

```ts
export default { dts: true };
```

多出 `.d.ts`，编辑器才能跳到类型。这一步通常用 rollup-plugin-dts 把声明合并起来，不是在做全量类型检查。

**React 留在外面**

```ts
export default { external: ['react', 'react-dom'] };
```

库不自带 React，安装这个包的项目自己提供，避免页面上两份 React。

**边改边打**

```bash
npx tsup src/index.ts --watch
```

保存入口就重新打包，用来核对 `dist`。发布前再跑一次不带 `--watch` 的干净构建。

**最常见的错：** 以为 tsup 跑过就等于类型检查通过。JS 转译是 esbuild，快，但不跑 `tsc` 的全量检查。发版前还要执行 `npx tsc --noEmit`。这行只报类型错误，不改 `dist`。跳过它，就可能把类型错误的包发出去。

对着 `dist` 点三个文件名：`index.js`、`index.cjs`、`index.d.ts`。少了哪一个，就回到上面四项里查 `format`、`dts` 或入口路径。三个都在，再改 `package.json` 的指向。

`package.json` 要和产物对上：`type` 为 `module` 时，`main` 指向 `./dist/index.cjs`，`module` 指向 `./dist/index.js`，`types` 指向 `./dist/index.d.ts`。`exports` 里 `import` 走 js，`require` 走 cjs，`types` 走声明。文件名对不上，打包成功也引用不到。

本地用包的人如果还是拿到旧的 `dist`，先看是不是 `--watch` 没开、或 `clean` 把刚生成的声明清掉后又没跑完。发布目录只保留一次不带 watch 的构建结果。

复杂 re-export 让 `dts: true` 失败时，再改成 `dts: { compilerOptions }`，或单独执行 `tsc --emitDeclarationOnly`。不要先关 `dts` 把类型从包里拿掉。

## 中级

要放进仓库、反复打的库，用 `tsup.config.ts`，仍然控制在 15 行以内：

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

- `entry`：公开入口。先保持一个，多文件再加。
- `format`：ESM 和 CJS。只给现代打包器使用的库可以只留 `esm`，但要同时改 `package.json`。
- `dts`：合并声明。失败再细化，不要在这里塞一整份 tsconfig。
- `splitting`：配合动态 `import()` 拆块。单文件工具库没有动态导入时，可以关掉。
- `clean`：每次先清 `dist`，避免旧的 cjs 残留。
- `external`：React 不打进去。其它 `peerDependencies` 同样加进来。
- `target`：esbuild 的语法目标。没有旧环境需求就保持 `es2022`，不要随手降到 es5。
- `treeshake`：删掉没用到的导出。库的入口如果有「只导入就执行」的代码，先确认不会被摇掉再开。

什么时候用这份配置：以后把一个入口简单的包单独发 npm。什么时候别动：本仓库现在的 `packages/*`。它们是源码，Vite 在 workspace 里直接解析，没有 tsup 发布流程。加上这份文件不会让应用的 `vite build` 变快，还会多出一套谁来跑的问题。

这些场合不用 tsup：

- 要开发服务器、HTML、HMR：用 Vite。
- 要完整的 Rollup 插件、输出很特别：手写 Rollup。
- 已经是 Vite 8 的应用：不必再套一层 tsup。
- 文档在讲 VoidZero 的新库工具：看 tsdown 或 `vp pack`。本仓库还没有改用它们。

`banner` 和 `esbuildOptions` 能碰到 esbuild 的底层，但那是下一层的事。这份 15 行能打出双格式就先停。

## 高级

声明合并失败，或要在产物里塞一段固定文本时，再动底层。现在 `dist` 已经正确，用不上也没关系。

```ts
import { defineConfig } from 'tsup';

export default defineConfig({
  banner: { js: '/* my-lib */' },
  dts: { compilerOptions: { skipLibCheck: true } },
  esbuildOptions(options) {
    options.banner = { js: '/* via esbuild */' };
  },
});
```

`banner` 写在 tsup 这一层，会加到产物开头。`esbuildOptions` 把同样的能力直接交给 esbuild，两处都写会重复，只留一处。`dts.compilerOptions` 在声明阶段出问题时再填，例如跳过依赖库的类型检查。能用 `dts: true` 就不要抄这段。

仍然失败时，声明改走单独的命令，转译继续用 tsup：

```bash
npx tsc --emitDeclarationOnly
```

这样 `.d.ts` 由 TypeScript 按工程配置发出，不再经 rollup-plugin-dts 合并。入口文件的 re-export 特别绕时才值得拆开。没有这个症状，就保持中级那份配置。

watch 只用于本地看 `dist`。发布用一次 `clean` 过的正式构建，再加上 `tsc --noEmit`。不要把 watch 进程的产物直接当发布包。

`target` 决定 esbuild 把语法降到哪一档。配置里的 `es2022` 适合现在的 Node 和现代浏览器。没有人在旧浏览器里直接跑这个库时，不要把它改成 `es5`，体积会上去，也解决不了类型问题。

## 看完你应该能

- 用一条命令打出 ESM、CJS、d.ts，并清掉旧的 `dist`。
- 在 `tsup.config.ts` 里打开双格式、sourcemap，并把 React 放进 `external`。
- 让 `package.json` 的 `main`、`module`、`types`、`exports` 指向这三份产物。
- 发版前跑 `tsc --noEmit`，不把 tsup 当成类型检查。
- 说明本仓库的 workspace 包还不用加 tsup，复杂库再回到 Rollup。
