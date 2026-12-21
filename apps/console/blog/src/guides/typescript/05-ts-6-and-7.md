# 5. TypeScript 6.0 与 7.0

**6.0（2026-03）** 仍是 JavaScript 实现的编译器。这一版用来改默认值、扔掉旧选项。类型系统和 5.9 仍是同源的。

**7.0（2026-07）** 是同一套类型逻辑的 Go 原生移植。预览包曾经叫 `@typescript/native-preview`。7 不是一套新的类型语法。能干净通过 6.0、并且打开 `stableTypeOrdering`、又不设置 `ignoreDeprecations` 的代码，到 7.0 里应按同样的结果通过。

本仓库停在 `~6.0.3`。根 `package.json` 的 `devDependencies` 和 `pnpm.overrides` 都是这一支，`@packages/openapi` 也是。原因见 [和本仓库](./04-this-repo.md)：稳定版还没有 `import 'typescript'`，`@hey-api/openapi-ts` 用不上。

## 入门

### 6 改假定，7 改谁来跑

6 改的是「没写某个选项时，编译器替你假定什么」。7 改的是「谁来跑这个检查」：从 Node 里的 JavaScript，换成 Go 写的原生程序。

```json
{
  "devDependencies": {
    "typescript": "~6.0.3"
  }
}
```

工作区里的 `tsc` 还是 `node` 跑的 JavaScript 编译器，带编译器接口。联合、泛型、`satisfies` 在 6 和 7 是同一套，见 [类型系统](./02-type-system.md)。

### 类型写法不用为 7 重学

能在 6.0.3 上通过的类型，按 7 的目标也应该通过。你要改的是配置和依赖，不是把 `string | number` 换成别的语法。

```ts
type Id = string | number;

function label(id: Id) {
  if (typeof id === 'string') return id.toUpperCase();
  return String(id);
}
```

这段在 6 和 7 里表示同一件事。版本差在默认值和编译器程序，不在 `typeof` 收窄。

### 默认值对照表在时间线里

6/7 没写在 json 里的选项，按 [版本时间线](./01-version-timeline.md) 那张默认值表。下面几节把日常会撞上的几项拆开。

```json
{
  "compilerOptions": {
    "strict": true,
    "module": "ESNext",
    "moduleResolution": "bundler"
  }
}
```

写出来是为了读配置的人能看见。6 的默认已经是 `strict: true` 和 `module: esnext`。本仓库的共享配置把它们又写了一遍，见 [和本仓库](./04-this-repo.md)。

## 初级

### strict 默认打开

`strict` 在 6/7 默认 `true`。5.x 里靠「没写就等于 false」放过的 `null`，现在会报错。子开关见 [编译选项与工程](./03-compiler-and-project.md)。

```ts
function len(text: string) {
  return text.length;
}
```

`len(null)` 在 6 的默认检查里会失败。允许空就写成 `string | null`，再在函数里判断。

### types 默认是空数组

全局类型不再从 `node_modules/@types` 自动灌进来。旧行为要写 `"types": ["*"]`。本仓库的前端写的是 Vite 那一个。

```json
{
  "compilerOptions": {
    "types": ["vite/client"]
  }
}
```

这行在 `packages/ts-config/tsconfig.frontend.json`。不写的话，6 不会替你把 `@types` 全收进来，`import.meta.env` 上 Vite 的名字会缺类型。

### rootDir 默认是配置所在目录

`rootDir` 默认变成 tsconfig 所在的目录 `./`。5.x 会去推断所有输入文件的公共根。

```json
{
  "compilerOptions": {
    "rootDir": "./src"
  }
}
```

源码都在 `src/`、旁边还有脚本时，写成 `"./src"`，那些脚本才不会被算进同一棵源码树。本仓库的共享 json 没有写 `rootDir`，各应用用 `include` 圈文件。

### module 和 target 的默认变新了

`module` 的默认成了 `esnext`，不再经常被推断成 `commonjs`。`target` 默认是当前稳定的 ES，也就是紧挨着 `esnext` 的那一档，例如 ES2025。

```json
{
  "compilerOptions": {
    "module": "ESNext",
    "target": "ESNext"
  }
}
```

本仓库的 base 把两项都写成 `ESNext`。Vite 打包时还会再降一层，那是 `vite.config.ts` 里的 `build.target`，和 `tsc` 的 `target` 各管各的。

### 副作用导入默认要能解析

`noUncheckedSideEffectImports` 在 6/7 默认打开。`import './setup'` 必须真能解析到一个模块。

```ts
import './setup';
```

路径写错会报错。本仓库的 base 里写了 `true`，和 6 的默认一致。

### baseUrl 被弃用

6 弃用 `baseUrl`，7 删除它。`paths` 的目标以 `./` 开头，相对这份 tsconfig 所在的目录。

```json
{
  "compilerOptions": {
    "paths": { "@/*": ["./src/*"] }
  }
}
```

本仓库的应用 tsconfig 已经是这种写法，json 里没有 `baseUrl`。把 `baseUrl` 加回去，6 里是弃用警告。

### libReplacement 默认关掉

`libReplacement` 在 6 起默认关，7 继承。它管的是「用另一份声明换掉内置 lib」。关掉之后，用的就是 `lib` 指定的那一套。

```json
{
  "compilerOptions": {
    "lib": ["ESNext", "DOM"],
    "libReplacement": false
  }
}
```

本仓库没写 `libReplacement`，所以跟着默认：关。前端的 `lib` 仍是 `ESNext` 和 `DOM`。

### stableTypeOrdering 默认打开

`stableTypeOrdering` 让同一处类型打印出来的成员顺序保持稳定。6 默认打开。7 不能关掉它。

```json
{
  "compilerOptions": {
    "stableTypeOrdering": true
  }
}
```

普通业务代码不用为它改写法。有脚本在比较错误信息里的类型文本时，先在 6 里打开它看一遍，再考虑 7。

### ignoreDeprecations 只是把警告藏起来

`"ignoreDeprecations": "6.0"` 会压住 6 里的弃用警告。这些选项在 **7.0 会变成硬错误**。

```json
{
  "compilerOptions": {
    "ignoreDeprecations": "6.0"
  }
}
```

警告消失，不表示已经可以升 7。要删掉这行，让警告重新出现，再逐条改掉对应选项。本仓库的 tsconfig 里没有这一项。

## 中级

### 升 7 之前先在 6 里清完

顺序是固定的：先到 6，把警告清完，确认没设 `ignoreDeprecations`，并让 `stableTypeOrdering` 保持打开。7 会把 6 弃用的 compiler flag 变成错误。

```json
{
  "compilerOptions": {
    "strict": true,
    "types": ["vite/client"],
    "paths": { "@/*": ["./src/*"] }
  }
}
```

语言知识点不用重学。要改的是配置：显式写出 `strict`，把用到的全局 `@types` 列进 `types`，删掉 `baseUrl`，让 `paths` 以 `./` 开头。源码在子目录、又会被旁边的文件带进来时，再写 `"rootDir": "./src"`。

### 打开旧配置时按这个顺序看

每一条都对应 6 的一个默认或一项弃用。改完再跑检查。

- 有 `"ignoreDeprecations": "6.0"` 就先删掉，让警告重新出现，再逐条改掉对应选项。
- 有 `baseUrl` 就删掉，把 `paths` 改成以 `./` 开头。本仓库已经是这样。
- `types` 没写时，6 会当成 `[]`。前端写上 `vite/client`。Node 脚本写上 `node`。
- `strict` 没写时，6 会当成 `true`。新的红线在 6 里改完，再考虑 7。
- `module` 没写时，6 会当成 `esnext`。还在用 `require()` 的文件要单独配，不能靠旧的推断。

`"types": ["*"]` 能恢复「收全部 `@types`」的旧行为。只在你确定需要全部全局类型时再写。本仓库的前端只列 `vite/client`，Node 那一份只列 `node`，Deno 后端写的是 `[]`。

### 编译器接口是不升 7 的原因

`import 'typescript'` 能拿到程序接口：读配置、建程序、拿诊断。6.0.3 有这套接口。7.0 的稳定版还没有。7.1 才计划另一套新 API，和现在不是同一个。

```ts
import ts from 'typescript';

const source = ts.createSourceFile('a.ts', 'export const n = 1;', ts.ScriptTarget.Latest, true);
```

这段依赖 JavaScript 版的 `typescript` 包。`@hey-api/openapi-ts` 用的就是这种接口，所以本仓库不把 `typescript` 换成 7。生成命令本身在 `@packages/openapi` 里是 `openapi-gen`，类型检查仍吃这份 `~6.0.3`。

### 官方的两份并存，本仓库不用

有的仓库升 7 是为了速度，可是工具还要 6 的 JavaScript API。官方的过渡是把两份装在一起。

```json
{
  "devDependencies": {
    "@typescript/native": "npm:typescript@^7.0.2",
    "typescript": "npm:@typescript/typescript6@^6.0.2"
  }
}
```

`@typescript/native` 提供 7 的原生 `tsc`。名为 `typescript` 的包实际装的是 6，让 `import 'typescript'` 和 `tsc6` 仍指向 JavaScript 编译器。

本仓库不这么装。`typescript` 这个名字就指向 `~6.0.3`，根上的 `pnpm.overrides` 也锁着同一支。Oxlint 负责 JS/TS 的 lint，这里不跑 typescript-eslint 的 type-aware 规则。即便如此，生成 SDK 的工具仍要编译器接口，版本就停在 6。

### 不要执行升到 7 的安装

装 7 的命令是 `pnpm add -D typescript@^7`。那样做之后，工作区里的 `tsc` 会变成原生可执行文件，不再是 `node tsc.js`。

```json
{
  "pnpm": {
    "overrides": {
      "typescript": "~6.0.3"
    }
  }
}
```

只改 `devDependencies` 的一行，还会被 `overrides` 拉回 6.0 这一支。两处一起改，才会真的升到 7。现在不要改。编辑器方面，VS Code 有 TS 7 专用扩展，以各编辑器自己的文档为准。

### 和模块相关、6 之前就已经有的选项

这些不是 6 新造的语法，但升到 6 时容易和默认的 `module: esnext` 抄混。版本起点记在 [版本时间线](./01-version-timeline.md)。

| 选项 | 版本 | 在 6/7 里意味着 |
| --- | --- | --- |
| `moduleResolution: bundler` | **≥5.0** | Vite 应用用这个。本仓库的 base 就是它 |
| `verbatimModuleSyntax` | **≥5.0** | 类型导入必须 `import type`。base 已打开 |
| `erasableSyntaxOnly` | **≥5.8** | 拒绝 `enum`。base 已打开 |
| `module: nodenext` | 4.7+ | 纯 Node 包用。`tsconfig.backend-node.json` 写成了 `NodeNext` |

Vite 应用继续用 `bundler`。发给 Node 的库用 `NodeNext`。两套不要抄混。

## 高级

日常页面先用不上。7 快在实现，不在语法。你写组件时不用记这些旗标，也不用在依赖里装两份 TypeScript。

### 速度大约是 8 到 12 倍

官方在 vscode、sentry 那类仓库上，全量 `tsc` 大约是 **8–12 倍**。内存往往略降。编辑器从打开文件到第一条红线，也会快一个数量级。

```bash
tsc --noEmit
```

这条命令在 7 里仍是只检查、不写 JavaScript。变的是完成它所花的时间。解析、检查、产出可以并行。`--watch` 换了文件监视（Parcel watcher 的 Go 移植），大的 `node_modules` 上更省。

### 三个并行旗标

默认已经有并行。`--checkers` 的默认是 **4**。不必第一天就改。

| 旗标 | 作用 | 注意 |
| --- | --- | --- |
| `--checkers N` | 类型检查 worker，默认 **4** | 加大会变快，也更吃内存 |
| `--builders N` | `tsc --build` 同时建几个 project | 会被工程依赖卡住；和 checkers **相乘** |
| `--singleThreaded` | 全部改成单线程 | 用来对比 6、调试，或在小机器的 CI 上限制核数 |

```bash
tsc --checkers 4 --builders 4
```

4 个检查 worker，再乘上 4 路项目构建，笔记本和小的 CI 不要这样开。本仓库还在 6，这些旗标现在用不上。

### tsc -b 和打包仍然是两条线

速度变了，命令的分工没变。`tsc --noEmit` 仍然只检查。`tsc -b` 仍然按 build mode 走。7 多了上面的并行旗标，名字本身还在。

```bash
pnpm typecheck
```

仓库根的这条命令会跑各应用的 `tsc -b --noEmit`，以及 `@packages/openapi` 的 `tsc -p tsconfig.json --noEmit`。应用的 tsconfig 里没有 `references`。换成 7 的 `tsc` 之后，这条脚本的分工不变：它仍不代替 Vite。

### 打包器不做这份检查

esbuild、Oxc、swc 做的是转译和打包，默认不做完整的类型检查。7 仍然是会完整检查的 `tsc`，只是实现从 JavaScript 换成了 Go。

```json
{
  "scripts": {
    "typecheck": "turbo run typecheck --filter=./apps/console/* --filter=@packages/openapi"
  }
}
```

Vite 8 的生产构建照样用 Oxc/Rolldown 产出 JavaScript。`pnpm typecheck` 仍应跑 `tsc`，不论那份 `tsc` 是 5、6 还是 7。打包通过，不能代替类型检查。

### 编辑器走 LSP

7 的编辑器集成走语言服务器，而不是在编辑器进程里跑一份 JavaScript 编译器。检查结果要对齐 6.0，并且遵守 `stableTypeOrdering`。

```json
{
  "compilerOptions": {
    "stableTypeOrdering": true
  }
}
```

同一段错误里，类型成员的打印顺序在 7 里是稳定的，而且不能关。你对照 6 和 7 的诊断文本时，先在 6 里打开这项。

## 看完你应该能

- 用一句话说清：6 改默认值，7 把同一套检查换成 Go 实现。
- 列出升到 6 时要核对的几件：`strict`、`types`、`module`、`baseUrl`、`ignoreDeprecations`。
- 说明 `"ignoreDeprecations": "6.0"` 只是暂时压警告，这些选项在 7 里会变成错误。
- 读懂「`typescript` 指向 6、另装 7」那段依赖，并说明本仓库为什么保持 `~6.0.3` 单份安装。
- 说出页面打包和 `pnpm typecheck` 是两条线，打包器不代替 `tsc`。
