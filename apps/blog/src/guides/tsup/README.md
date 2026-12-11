# tsup

**定位：** 基于 esbuild 的库打包命令，配置很少，作者是 egoist。一条命令把 TypeScript 打成 ESM、CJS 和 d.ts。本仓库没有用 tsup：应用用 Vite；VoidZero 新栈里的库打包更常提到 tsdown。

tsup 是包在打包器上面的一层：JS 转译走 esbuild，声明文件常用 Rollup 的 rollup-plugin-dts。应用开发服务器是 Vite。Webpack 是更早的应用打包器。Rolldown 是 Rust 写的 Rollup 后继，Vite 8 用它打应用，不是 tsup 的引擎。

仓库：[github.com/egoist/tsup](https://github.com/egoist/tsup)

| | 文档 |
| --- | --- |
| 1 | [版本](./01-version-timeline.md) |
| 2 | [用法与边界](./02-usage.md) |

## 入门

先读版本那篇。这一步只要会把 tsup 对上 esbuild：它没有一套独立的「语言版本」，跟着转译引擎走。本仓库 `packages/*` 也还没有这条命令。

```bash
npx tsup src/index.ts --format esm,cjs --dts --clean
```

在一个库目录里执行后，`dist` 里会有 ESM、CJS 和声明文件。这是教学命令，不是本仓库的脚本。

## 初级

再读用法篇的前半。这一步只要会改格式、声明文件和 `external`。JS 转得再快，也不等于做过类型检查。

```bash
npx tsup src/index.ts --watch
```

保存入口会重新打包，用来看 `dist` 是否跟着变。

```ts
export default { external: ['react', 'react-dom'] };
```

React 留在库外面，使用方自己安装。

**最常见的错：** 以为 tsup 跑完就做完了类型检查。发版前还要 `tsc --noEmit`。

## 中级

用法篇里的 `tsup.config.ts` 是要发 npm 时才提交的那份。本仓库的 workspace 包由 Vite 直接解析源码，不要为了「统一工具」加上这份配置。

```ts
export default {
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
};
```

入口打成两种格式，并生成 `.d.ts`。什么时候用：以后要把一个入口简单的包发出去。什么时候别动：本仓库 `packages/*` 仍由 Vite 直接解析源码，不要先加这份配置。React 组件库还要把 `react` 写进 `external`。

## 高级

`banner`、`esbuildOptions`、以及声明文件生成失败后的 `tsc --emitDeclarationOnly`，都是包要发出去之后才碰。现在用不上也没关系。复杂 UI、SFC、要很多 Rollup 插件时，改回手写 Rollup，而不是把 tsup 撑成第二套构建系统。

```ts
export default { banner: { js: '/* my-lib */' } };
```

这行只在产物开头加注释。没有这需要就别写。

## 看完你应该能

- 用一条命令把 `src/index.ts` 打成 ESM、CJS 和 d.ts。
- 说明 tsup 用 esbuild 转译，类型检查仍要另跑 `tsc --noEmit`。
- 在配置里把 React 放进 `external`，并让 `package.json` 的 exports 指向 `dist`。
- 说出本仓库为什么还没有 tsup 发 npm 的流程。
- 知道该换手写 Rollup 或去看 tsdown 的场合，而不是继续加插件。
