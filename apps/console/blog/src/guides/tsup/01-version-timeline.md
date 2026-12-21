# 1. tsup 版本与定位

tsup 没有一套独立的大版本故事，它跟着 esbuild 转译。用它以前先看引擎，再看本仓库到底有没有这条命令。

| 线 | 说明 |
| --- | --- |
| tsup 6/7 | 常用；Node 16+ |
| tsup 8 | 依赖更新、dts 仍多靠 Rollup 插件 |
| esbuild 0.19–0.25 | 真正转译/压缩的引擎 |
| **tsdown** | VoidZero 侧、给 Vite+ 的库打包；API 类似「下一代 tsup」，本仓库未用 |

表里的版本范围保持原样。搜过仓库的 `package.json`：没有 `tsup`，没有 `tsdown`，也没有把 `esbuild` 写成直接依赖。应用依赖的是根上的 `vite: ^8.0.1`。Vite 8 的转换是 Oxc，生产和预构建是 Rolldown。

## 入门

### 先分两列

看表先分两列：tsup 自己的 6、7、8 是命令行的迭代；真正把 TS 转成 JS 的是 esbuild 0.19–0.25。

```bash
npx tsup src/index.ts --format esm
```

在库项目里执行后，得到一份 ESM。tsdown 是旁边的新工具，不是 tsup 8 的别名。本仓库没有用 tsup，也没有用 tsdown。

### 它把默认值收成一条命令

手写 Rollup 时要自己排 resolve、commonjs、typescript、dts、双格式和 external。

```bash
npx tsup src/index.ts --format esm,cjs --dts --clean
```

tsup 把这些收成默认值和几个开关。这是教学命令，不是本仓库 `package.json` 里的脚本。

### Node 16 对上 6/7 那一行

表里 tsup 6/7 写的是 Node 16+。

```bash
node -v
```

更老的 Node 先升级，而不是把 `target` 降到特别老。本仓库跑 Vite 8 时，Node 还要满足 Vite 5 以来的 18+。两条线都要满足时，按更高的那条。

### 本仓库的包怎么被用到

`packages/*` 现在是源码直接交给 Vite 解析（workspace）。

```bash
vite
```

没有 tsup 发 npm 的流程。应用目录的 `dev` 脚本就是 `vite`。

## 初级

### 格式和声明

每天改的是命令行上的格式和声明文件，不是去锁 esbuild 的小版本。

```bash
npx tsup src/index.ts --format esm,cjs --dts --clean
```

`--format` 出 ESM 和 CJS，`--dts` 出声明，`--clean` 先清 `dist`。适合 cli、工具包、简单组件库。

### 写进配置是同一组开关

命令行参数多了，就放进 `tsup.config.ts`。

```ts
export default { format: ['esm', 'cjs'], dts: true };
```

CSS 和 Vue SFC 要额外插件，复杂 UI 库常常不够。那种库手写 Rollup，或继续用 Vite 做应用。

### dts 不是类型检查

表里写了 tsup 8 的 dts 仍多靠 Rollup 插件。那是在合并 `.d.ts`。

```bash
npx tsc --noEmit
```

这行只报类型错误，不改 `dist`。esbuild 一行版本号变了，只说明转译引擎变了，不会让 tsup 突然变成类型检查器。

### target 跟引擎走

语法目标写给 esbuild。

```ts
export default { format: ['esm', 'cjs'], dts: true, target: 'es2022' };
```

没有要兼容的旧运行时，就不要把它降到特别老。本仓库浏览器产物的目标在 Vite 配置里，是 `build.target: 'es2015'`，不要抄到 tsup 上互相覆盖。

**最常见的错：** 把 tsup 8 当成「会做全量类型检查的 tsc」。类型错误要另查。

## 中级

### 用最后一行做边界

选工具时用表的 **tsdown** 那一行做边界。本仓库未用。

| 你要做的事 | 用谁 |
| --- | --- |
| 应用开发服务器、HMR | Vite |
| 已经是 Vite 8 的应用再打一份库命令 | 先别套 tsup |
| 小库，要 ESM/CJS/d.ts | tsup 6/7/8 |
| 新的 VoidZero 库打包 | 看 tsdown，本仓库未用 |
| 要很多 Rollup 插件 | 手写 Rollup |

什么时候按表加 tsup：以后把某个包抽出去单独发 npm，而且入口简单。什么时候别动：现有的 `apps/console/*/vite.config.ts` 和 workspace 源码。

### 一份库配置

`defineConfig` 来自 `tsup` 这个包。本仓库还没装它，所以这段只存在于将来要发的库里。

```ts
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  target: 'es2022',
  clean: true,
});
```

`entry` 先保持一个。`clean` 每次先清 `dist`。

### 和 Vite 8 的引擎不要混

Vite 8 生产打包和依赖预构建是 Rolldown，转换是 Oxc。

```bash
vite --version
```

tsup 的转译引擎仍是表里的 esbuild 0.19–0.25。不要在应用的 `build` 脚本里再接一条 tsup。现有脚本是 `node ../../../scripts/deploy/emit_deploy_tag_env.mjs && tsc -b && vite build`。

### 声明文件阶段认 Rollup

你没写 `rollup.config.mjs`，`--dts` 仍可能拉起 rollup-plugin-dts。

```bash
npx tsup src/index.ts --dts
```

所以 Rollup 那篇仍然要会读 `resolveId` 一类钩子。失败时看声明合并，不要先去改 esbuild 的小版本。

### 外部依赖从 6/7 到 8 都要写

版本迭代没有取消 `external`。React 组件库每一代都要把 React 留在包外。

```ts
export default { external: ['react', 'react-dom'] };
```

写在 `peerDependencies` 里的包同样加进来。本仓库应用把 React 打进 `react-vendor` chunk，那是站点的 `appManualChunks`，不是 tsup 的 `external`。

## 高级

### 声明合并失败

只有在声明文件阶段失败、或要对照 esbuild 版本排错时，才动下面两处。

```ts
export default {
  dts: { compilerOptions: { skipLibCheck: true } },
};
```

`skipLibCheck` 跳过依赖库的类型检查，用来让声明步骤先通过。能用 `dts: true` 就不要抄这段。这不代替 `tsc --noEmit`。

### 改走 tsc 出声明

复杂的 re-export 合并失败，不是 esbuild 0.19–0.25 的转译坏了。

```bash
npx tsc --emitDeclarationOnly
```

这行不经过 tsup 的 dts 打包，直接按 TypeScript 出声明。转译仍可以继续用 tsup。两条命令同时写进仓库之前，先确认真的有一个要发的包。本仓库还没有。

### banner 是产物文本

要在文件头加注释时，写在 tsup 这一层。

```ts
export default { banner: { js: '/* my-lib */' } };
```

`esbuildOptions` 里再写一遍 `banner` 会重复。只留一处。没有许可证或文件头需求就不要写。

### esbuildOptions 碰到底层

tsup 没暴露的 esbuild 选项，从回调里改。

```ts
export default {
  esbuildOptions(options) {
    options.legalComments = 'none';
  },
};
```

能用 tsup 自己的 `target`、`sourcemap`、`external` 表达的，不要绕进回调。回调和顶层写同一件事时，只留顶层。

### 本仓库不因为 tsdown 改脚本

表的最后一行是生态方向。仓库没有这条命令。

```bash
vite build
```

应用保持 Vite。`packages/*` 继续由 workspace 解析。等真的有一个要发出去的入口简单的包，再在那个包里选择 tsup 或 tsdown，不要先改各应用的 `package.json`。

## 看完你应该能

- 把 tsup 6/7/8 和 esbuild 0.19–0.25 分成「命令」和「转译引擎」。
- 用一条命令打出 ESM、CJS 和 d.ts，并先清掉旧的 `dist`。
- 说明 dts 合并常用 Rollup 插件，类型检查不是 tsup 的默认步骤。
- 说出本仓库未用 tsup，也未用 tsdown，包仍由 Vite 解析源码。
- 知道声明文件失败时可以改 `dts.compilerOptions` 或改走 `tsc --emitDeclarationOnly`。
- 把 Vite 8 的 Oxc、Rolldown 和 tsup 的 esbuild 分成三条链。
