# 1. TypeScript 版本时间线

这张表回答一件事：某个写法从哪一版开始有。先看表，再用后面四层决定你现在要记哪几行。

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 1.0 | 2014 | 标注 JS 的超集 |
| **2.0** | 2016 | `null` 检查（`--strictNullChecks`） |
| 2.1 | 2016 | `keyof` / mapped types |
| 2.8 | 2018 | 条件类型 `T extends U ? X : Y` |
| **3.0** | 2018 | Project References、`unknown`、剩余元组 |
| 3.7 | 2019 | 可选链 `?.`、空值合并 `??`、assertion functions |
| 3.8 | 2020 | `import type` / `export type` |
| **4.0** | 2020 | 可变元组、class 属性推断 |
| 4.1 | 2020 | 模板字面量类型、key remapping |
| 4.5 | 2021 | `Awaited<T>`、`.mts/.cts` |
| **4.9** | 2022-11 | **`satisfies` 操作符** |
| **5.0** | 2023-03 | 标准装饰器、`const` 类型参数、**`moduleResolution: "bundler"`**、`verbatimModuleSyntax` |
| 5.4 | 2024 | `NoInfer<T>` |
| 5.5 | 2024 | 推断类型谓词、`isolatedDeclarations` 起步 |
| 5.8 | 2025 | **`erasableSyntaxOnly`**（禁 enum/namespace 等擦不掉的语法） |
| 5.9 | 2025 | 5.x 收官 |
| **6.0** | 2026-03 | **过渡大版本**：改默认值、弃用旧 flag；类型系统与 5.9 仍同源（JS `tsc`）。本仓库锁 `~6.0.3` |
| **7.0** | 2026-07 | **Go 原生移植**；检查结果对齐 6.0；全量检查大约快 8–12 倍；**7.0 无稳定编译器 API**（计划 7.1） |

## 入门

先只记一行：本仓库用 **6.0.3**，不升 7。

6.0（2026-03）仍是 JavaScript 写的 `tsc`，别人可以用 `import 'typescript'` 调用它。7.0（2026-07）换成了 Go 原生编译器。7 的稳定版还没有这套接口，`@hey-api/openapi-ts` 用不上，所以这里不升。类型语法没有另起一套。6 和 5.9 的类型系统仍是同源的。

依赖里是这样锁的：

```json
{
  "devDependencies": {
    "typescript": "~6.0.3"
  }
}
```

结果：包管理器留在 6.0 的补丁号上，不会跳到 7。装好之后，`tsc` 还是在 Node 里跑的 JavaScript 编译器。

5.x 以及更早的版本，补丁号只修回归，不改你要学的语法。表是用来查的。

这一层可以不管 1.0 到 5.9 每一行的细节，也可以不管 `--checkers` 和 `ignoreDeprecations`。

## 初级

写代码时用这张表确认「我们这版有没有这个写法」。下面四件是日常会碰到的变化。语言本身在 6 里没有换皮，变的是默认要不要检查。

`strict` 在 **6/7 默认 true**。`null` 不能赋给 `string`。这项检查 **2.0** 就有，老项目以前常常没开。

```ts
function len(text: string) {
  return text.length;
}
```

这是在干什么：参数必须是字符串，传入 `null` 会在检查期报错。

`unknown` 从 **3.0** 开始，用来接住「还不知道是什么」的值。`import type` 从 **3.8** 开始，把类型导入和运行时导入分开。

```ts
function show(value: unknown) {
  if (typeof value === 'string') return value.toUpperCase();
  return '';
}
```

这是在干什么：先承认类型未知，确认是字符串之后再调用方法。

`satisfies` 从 **4.9**（2022-11）开始。它检查形状，又把更具体的字面量留下来。

```ts
const cfg = { port: 80 } as const satisfies { port: number };
```

这是在干什么：确认 `port` 是数字，同时让类型停留在字面量 `80`，而不是被拓宽成 `number`。

`moduleResolution: "bundler"` 从 **5.0**（2023-03）开始，给 Vite 用。`erasableSyntaxOnly` 从 **5.8**（2025）开始，禁止 `enum` 这种擦不掉、会留在产物里的语法。

```ts
type Status = 'on' | 'off';
```

这是在干什么：用字符串联合表示状态。本仓库打开了 `erasableSyntaxOnly`，`enum` 过不了检查。

最常见的一个错：看见表里很早的语法就照抄。版本里有 `enum`，不代表本仓库允许。先看 **6.0** 那一行，再看我们打开的检查。

日常要查「类型从哪版开始」，看这张小表：

| 知识点 | 版本 |
| --- | --- |
| `interface` / `type` / 联合 / 交叉 | 早期 |
| 泛型 | 早期 |
| `strictNullChecks` | **≥2.0** |
| `unknown`（替代不该用的 `any`） | **≥3.0** |
| 条件类型 / `infer` | **≥2.8** |
| 模板字面量类型 | **≥4.1** |
| `satisfies` | **≥4.9** |
| `const` type parameter | **≥5.0** |

可选链 `?.` 和 `??` 是 **3.7** 的事，已经是 JavaScript 里的普通写法。`Awaited<T>` 从 **4.5** 开始。这些不用为了 6 重新学。

## 中级

升级时不要从 1.0 往下读。先看你离开的那一版，和 **6.0** 之间默认值变了什么。**6 的破坏来自默认值和弃用，不是一套新语法。** 7 的检查语义跟 6，实现换成了 Go，编辑器走 LSP。

`tsconfig` 里没写这些选项时，升到 **≥6.0**（7 继承同样的默认）行为会变：

| 选项 | 5.x 缺省 | **≥6.0（7 继承）** |
| --- | --- | --- |
| `strict` | `false` | **`true`** |
| `module` | 常被推断成 `commonjs` 一类 | **`esnext`** |
| `target` | 偏老 | 当前稳定 ES（紧挨着 `esnext` 的那一档，如 ES2025） |
| `noUncheckedSideEffectImports` | 关 | **开** |
| `libReplacement` | 开 | **关** |
| `stableTypeOrdering` | 可关 | **开且 7 不能关** |
| `rootDir` | 推断公共根 | **默认为 `./`（tsconfig 所在目录）** |
| `types` | 自动收 `node_modules/@types` | **默认 `[]`，要全局类型必须显式列出**（旧行为 `"types": ["*"]`） |

一份 Vite 应用迁到 6 时，先把会变的默认值写出来：

```json
{
  "compilerOptions": {
    "strict": true,
    "module": "ESNext",
    "moduleResolution": "bundler",
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "noEmit": true,
    "types": ["vite/client"],
    "rootDir": "./src",
    "jsx": "react-jsx"
  }
}
```

这是在干什么：把 6 会改掉的默认值写死，并加上本仓库真正在用的几项。前端要 Vite 的全局类型时，`types` 写成 `["vite/client"]`。源码在 `src/` 里，就把 `rootDir` 写成 `"./src"`。

什么时候用这张默认值表：准备改 `typescript` 的版本，或旧项目一升上来就多出一大串报错。什么时候别用：你只是给函数加参数类型。那种改动看 [类型系统](./02-type-system.md) 就够。

6.0 可以用 `"ignoreDeprecations": "6.0"` 暂时压住警告。**7.0 会把 6 里弃用的选项变成硬错误。** 官方的顺序是先升 6、清掉警告，再考虑 7。本仓库已经停在 6，并且不再写 `baseUrl`。`paths` 以 `./` 开头。

和模块相关、升级时容易配错的选项：

| 选项 | 版本 | 含义 |
| --- | --- | --- |
| `module: nodenext` | 4.7+ | 按 Node 的 ESM/CJS 规则 |
| `moduleResolution: bundler` | **≥5.0** | 给 Vite/webpack 用：允许扩展名、不强制 Node 的导出检查 |
| `allowImportingTsExtensions` | **≥5.0** | `import './a.ts'`，必须 `noEmit` 或 `emitDeclarationOnly` |
| `verbatimModuleSyntax` | **≥5.0** | 类型导入必须 `import type`，否则运行时会留下擦不掉的 import |
| `erasableSyntaxOnly` | **≥5.8** | 只允许能被抹掉的语法（禁 `enum`、`namespace`、参数属性） |
| `jsx: react-jsx` | **≥4.1**（配合 React 17 新运行时） | 不必 `import React` |

发给 npm、要给 Node 直接跑的库，按 `nodenext` 来配。Vite 应用用 `bundler`。两套不要抄混。

## 高级

7.0 换的是编译器的实现，不是类型语法。全量检查大约快 8–12 倍。这些现在用不上也没关系。本仓库继续用 6 的 JavaScript `tsc`。

和类型语法无关的差异：

| 点 | 含义 |
| --- | --- |
| 实现 | `tsc` 是原生二进制，不是 Node 里跑的 JS |
| 并行 | `--checkers`（类型检查 worker，默认 4）、`--builders`（`tsc -b` 并行项目）、`--singleThreaded` |
| `--watch` | 换了文件监视（Parcel watcher 的 Go 移植） |
| 编译器 API | **7.0 不带**；eslint / vue-tsc / svelte 等继续用 **6** 的 API |
| 并存 | `@typescript/typescript6` 提供 `tsc6`；可用 npm alias 让 `typescript` 指向 6、另装 7 的 `tsc` |

工具还要 `import 'typescript'`、命令行又想用 7 时，官方的过渡写法是：

```json
{
  "devDependencies": {
    "@typescript/native": "npm:typescript@^7.0.2",
    "typescript": "npm:@typescript/typescript6@^6.0.2"
  }
}
```

这是在干什么：`tsc` 走 7，需要编译器接口的工具走 6。**7.1** 才计划提供一套新的、不一样的 API。本仓库不这么装。`@hey-api/openapi-ts` 用的就是现在这份 6.0.3。

## 看完你应该能

- 在文首的表里指出本仓库的版本：6.0，2026-03，锁 `~6.0.3`。
- 说出 `satisfies` 从 4.9、`bundler` 从 5.0、`erasableSyntaxOnly` 从 5.8。
- 升级前先对照 6.0 的默认值表，而不是从 1.0 重读。
- 说明不能把依赖改成 `typescript@^7`：稳定版还没有 `import 'typescript'`。
- 要查某个写法的起始版本时，回到文首那张表，读对应的一行。
