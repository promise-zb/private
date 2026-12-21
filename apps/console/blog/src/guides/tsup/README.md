# tsup

**定位：** 基于 esbuild 的库打包命令，配置很少，作者是 egoist。一条命令把 TypeScript 打成 ESM、CJS 和 d.ts。本仓库没有用 tsup：应用用 Vite；VoidZero 新栈里的库打包更常提到 tsdown。

tsup 是包在打包器上面的一层：JS 转译走 esbuild，声明文件常用 Rollup 的 rollup-plugin-dts。应用开发服务器是 Vite。Webpack 是更早的应用打包器。Rolldown 是 Rust 写的 Rollup 后继，Vite 8 用它打应用，不是 tsup 的引擎。

仓库：[github.com/egoist/tsup](https://github.com/egoist/tsup)

| | 文档 |
| --- | --- |
| 1 | [版本](./01-version-timeline.md) |
| 2 | [用法与边界](./02-usage.md) |

搜过本仓库的 `package.json`：没有 `tsup`，也没有 `tsdown`。`packages/*` 是 workspace 源码，由 Vite 直接解析。下面的 `npx tsup` 是库项目里的教学命令，不是本仓库的脚本。本仓库打应用用 `vite` 和 `vite build`。

## 入门

### 对上 esbuild

先读版本那篇。tsup 没有一套独立的「语言版本」，跟着转译引擎走。

```bash
npx tsup src/index.ts --format esm,cjs --dts --clean
```

在一个库目录里执行后，`dist` 里会有 ESM、CJS 和声明文件。本仓库 `packages/*` 没有这条命令。

### 它打包的是库

入口是一个 TypeScript 文件，产物给别人 `import` 或 `require`。

```bash
npx tsup src/index.ts --format esm
```

应用的 HTML、端口和 HMR 不在这条命令里。那些用 Vite。

### 声明文件是另一步

`--dts` 多出 `.d.ts`。这一步常用 rollup-plugin-dts 把声明合并起来。

```bash
npx tsup src/index.ts --dts
```

它不是 `tsc` 的全量类型检查。类型错误要另跑 `npx tsc --noEmit`。

### 本仓库为什么没有它

应用用 Vite 8。库若只在这个 monorepo 里被别的包引用，Vite 会解析源码。

```bash
vite
```

加上 `tsup.config.ts` 不会让 `vite build` 变快。真要单独发 npm、入口又简单时，再在那个包里引入 tsup。现在仓库没有这个流程。

## 初级

### 边改边看

再读用法篇的前半。保存入口会重新打包。

```bash
npx tsup src/index.ts --watch
```

用来看 `dist` 是否跟着变。发布前再跑一次不带 `--watch` 的构建。

### 外部依赖

React 留在库外面，使用方自己安装。

```ts
export default { external: ['react', 'react-dom'] };
```

漏了会把 React 打进 `dist`，页面上就有两份。

### 双格式写进配置

和命令行的 `--format esm,cjs` 是同一组开关。

```ts
export default { format: ['esm', 'cjs'], dts: true };
```

`import` 用 ESM，`require` 用 CJS，编辑器看 `.d.ts`。

### 清掉上一次的产物

`--clean` 在开打之前删掉 `dist`，避免旧的 cjs 残留。

```bash
npx tsup src/index.ts --format esm,cjs --dts --clean
```

watch 进程的产物不要直接当发布包。

**最常见的错：** 以为 tsup 跑完就做完了类型检查。发版前还要 `tsc --noEmit`。

## 中级

### 要放进仓库的配置

用法篇里的 `tsup.config.ts` 是要发 npm 时才提交的那份。

```ts
export default {
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  external: ['react', 'react-dom'],
};
```

本仓库的 workspace 包由 Vite 直接解析源码，不要为了「统一工具」加上这份配置。

### package.json 要指向 dist

`main`、`module`、`types` 和 `exports` 跟产物文件名一致。

```json
{
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts"
}
```

文件名对不上，打包成功也引用不到。本仓库的应用包是 `"private": true`，不按这个方式发 npm。

### 和 Vite 8 的边界

已经是 Vite 8 的应用，不必再套一层 tsup。

```bash
vite build
```

Vite 8 的生产和预构建是 Rolldown，转换是 Oxc。tsup 的 JS 转译仍是 esbuild。两套引擎不要叠在同一个应用的 `build` 脚本上。本仓库应用的 `build` 是 `emit_deploy_tag_env.mjs`、`tsc -b`、`vite build`。

### 复杂库回到 Rollup

要很多 Rollup 插件、或输出很特别时，手写 `rollup.config.mjs`。

```js
plugins: [resolve(), commonjs()]
```

CSS 和 Vue SFC 要额外插件，复杂界面库常常不是一条 tsup 命令能收完的。

## 高级

### banner 和 esbuildOptions

产物开头要加一段固定文本时，只留一处。

```ts
export default { banner: { js: '/* my-lib */' } };
```

`esbuildOptions` 把同样的能力直接交给 esbuild。两处都写会重复。本仓库没有这个需求。

### 声明文件失败时

复杂 re-export 让 `dts: true` 失败，再改 `dts.compilerOptions`，或单独出声明。

```bash
npx tsc --emitDeclarationOnly
```

转译继续用 tsup。两条命令同时写进仓库之前，先确认真的有一个要发的包。本仓库还没有。

### target

语法降到哪一档，跟 esbuild 的 target 走。

```ts
export default { target: 'es2022' };
```

没有人在旧浏览器里直接跑这个库时，不要把它改成 `es5`。这解决不了类型问题。本仓库应用的语法目标是 Vite 的 `build.target: 'es2015'`，那是另一条链。

### tsdown

家族里对标 tsup 的新库工具叫 tsdown。本仓库未用。

```bash
vite build
```

不要为了文档里的 tsdown 先把 `packages/*` 改一遍。应用继续用 Vite。

## 看完你应该能

- 用一条命令把 `src/index.ts` 打成 ESM、CJS 和 d.ts，并说明这不是本仓库的脚本。
- 说明 tsup 用 esbuild 转译，类型检查仍要另跑 `tsc --noEmit`，声明合并常用 Rollup 插件。
- 在配置里把 React 放进 `external`，并让 `package.json` 的 exports 指向 `dist`。
- 说出本仓库为什么还没有 tsup 发 npm 的流程。
- 知道该换手写 Rollup 或去看 tsdown 的场合，而不是把 tsup 加进 `apps/console/*/package.json`。
