# 1. tsup 版本与定位

tsup 没有一套独立的大版本故事，它跟着 esbuild 转译。用它以前先看引擎，再看本仓库到底有没有这条命令。

| 线 | 说明 |
| --- | --- |
| tsup 6/7 | 常用；Node 16+ |
| tsup 8 | 依赖更新、dts 仍多靠 Rollup 插件 |
| esbuild 0.19–0.25 | 真正转译/压缩的引擎 |
| **tsdown** | VoidZero 侧、给 Vite+ 的库打包；API 类似「下一代 tsup」，本仓库未用 |

## 入门

看表先分两列：tsup 自己的 6、7、8 是命令行的迭代；真正把 TS 转成 JS 的是 esbuild 0.19–0.25。tsdown 是旁边的新工具，不是 tsup 8 的别名。本仓库没有用 tsup，也没有用 tsdown。

```bash
npx tsup src/index.ts --format esm
```

在库项目里执行后，得到一份 ESM。手写 Rollup 时要自己排 resolve、commonjs、typescript、dts、双格式和 external，tsup 把这些收成默认值。

## 初级

每天改的是命令行上的格式和声明文件，不是去锁 esbuild 的小版本。

```bash
npx tsup src/index.ts --format esm,cjs --dts --clean
```

`--format` 出 ESM 和 CJS，`--dts` 出声明，`--clean` 先清 `dist`。适合 cli、工具包、简单组件库。CSS 和 Vue SFC 要额外插件，复杂 UI 库常常不够。

```ts
export default { format: ['esm', 'cjs'], dts: true };
```

和上面的命令是同一组开关，写进配置后就不用每次重敲参数。

**最常见的错：** 把 tsup 8 当成「会做全量类型检查的 tsc」。表里写了 dts 仍多靠 Rollup 插件，那是在合并 `.d.ts`，不是在跑 `tsc --noEmit`。类型错误要另查。esbuild 一行版本号变了，只说明转译引擎变了，不会让 tsup 突然变成类型检查器。

## 中级

选工具时用表的最后一行做边界。本仓库 `packages/*` 现在是源码直接交给 Vite 解析（workspace），没有 tsup 发 npm 的流程。

| 你要做的事 | 用谁 |
| --- | --- |
| 应用开发服务器、HMR | Vite |
| 已经是 Vite 8 的应用再打一份库命令 | 先别套 tsup |
| 小库，要 ESM/CJS/d.ts | tsup 6/7/8 |
| 新的 VoidZero 库打包 | 看 tsdown，本仓库未用 |
| 要很多 Rollup 插件 | 手写 Rollup |

什么时候按表加 tsup：以后把某个包抽出去单独发 npm，而且入口简单。什么时候别动：现有的 `apps/*/vite.config.ts` 和 workspace 源码。不要为了表里的 tsdown 先把包改一遍，仓库还没有这条流程。

```ts
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  target: 'es2022',
});
```

`target` 跟 esbuild 的语法目标走。没有要兼容的旧运行时，就不要把它降到特别老。Node 16+ 对上 tsup 6/7 那一行；更老的 Node 先升级，而不是换打包参数。

## 高级

只有在声明文件阶段失败、或要对照 esbuild 版本排错时，才往下看。现在包还没发，用不上也没关系。

tsup 8 的 dts 仍然经常经过 rollup-plugin-dts。复杂的 re-export 合并失败，不是 esbuild 0.19–0.25 的转译坏了，而是声明文件那一步。可以改 `dts.compilerOptions`，或改成单独的 `tsc --emitDeclarationOnly`。

```bash
npx tsc --emitDeclarationOnly
```

这行不经过 tsup 的 dts 打包，直接按 TypeScript 出声明。转译仍可以继续用 tsup / esbuild。两条命令同时写进仓库之前，先确认真的有一个要发的包。本仓库还没有。

## 看完你应该能

- 把 tsup 6/7/8 和 esbuild 0.19–0.25 分成「命令」和「转译引擎」。
- 用一条命令打出 ESM、CJS 和 d.ts，并先清掉旧的 `dist`。
- 说明 dts 合并常用 Rollup 插件，类型检查不是 tsup 的默认步骤。
- 说出本仓库未用 tsup，也未用 tsdown，包仍由 Vite 解析源码。
- 知道声明文件失败时可以改走 `tsc --emitDeclarationOnly`。
