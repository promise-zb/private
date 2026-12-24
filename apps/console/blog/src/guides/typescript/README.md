# TypeScript

给会一点 JavaScript 的人补类型和编译选项。本仓库的 `tsc` 是 **`typescript: ~6.0.3`**（JavaScript 编译器，带编译器接口）。7.x 是 Go 原生编译器，稳定版还没有 `import 'typescript'` 这套接口。`@packages/openapi` 的 `openapi-gen` 和类型检查仍用 6.0.3，所以先不升。

官方：[typescriptlang.org](https://www.typescriptlang.org/) · [7.0 公告](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [6.0 公告](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/)

## 怎么读

| 顺序 | 文档 | 这一章真正要会的 |
| --- | --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) | 某个写法从哪一版开始，而不是背完整张表 |
| 2 | [类型系统](./02-type-system.md) | 从参数类型写到 `satisfies`、映射类型和工具类型 |
| 3 | [编译选项与工程](./03-compiler-and-project.md) | `strict`、`bundler`、`verbatimModuleSyntax`、工程怎么拆 |
| 4 | [和本仓库](./04-this-repo.md) | 这份仓库已经打开了哪些开关 |
| 5 | [6.0 与 7.0](./05-ts-6-and-7.md) | 6 改默认值，7 换编译器实现 |

下面四层按「先能写、再能配、最后才谈升级」排。每一层都列出要会的点，并指到对应的章。

## 入门

这一层结束时，你能给函数加上类型，并说清类型不会出现在浏览器里。

类型在检查的时候起作用。打包进浏览器的仍是 JavaScript。`interface` 不会变成运行时的校验。用户提交的 JSON 要拦截，那是校验库的事，不是 `tsc` 的事。

```ts
function hi(name: string) {
  return 'hi ' + name;
}

hi('Ada');
```

`hi('Ada')` 得到 `hi Ada`。`name` 换成数字，编辑器标红，这行到不了浏览器。

先记住这几件，细节都在 [类型系统](./02-type-system.md) 的入门和初级：

- 参数和返回值可以写上 `string`、`number`、`boolean`。
- `string | null` 表示「字符串或者空」。`strict` 打开之后，单独的 `string` 不能放 `null`。6 和 7 里 `strict` 默认就是 true。
- `any` 会把检查关掉。一时不知道类型，先写 `unknown`，确认过再用。
- 数组写成 `number[]`。固定两位写成元组 `[string, number]`。

本仓库锁的是 `~6.0.3`。看 [版本时间线](./01-version-timeline.md) 时，先找到 **6.0** 那一行，确认我们用的是仍带编译器接口的 JavaScript 版 `tsc`。表里 1.0 到 5.9 的每一行，是查「这个写法从哪一版才有」，不是现在要背的清单。

## 初级

这一层结束时，你能写每天都会碰到的类型，并知道两个会改变报错的开关。

去 [类型系统](./02-type-system.md) 的初级和中级，按这个顺序看：

1. 联合类型 `string | number`，用 `typeof`、`in`、相等比较把范围变小。
2. 可辨识联合：几种形状共用一个 `type` 字段，判断过 `'click'` 之后才能读 `x`。
3. 可选字段 `name?`。字段可以不写，读出来仍可能是 `undefined`。
4. `interface` 适合描述对象，也可以分几次声明再合并。联合和元组更适合写成 `type`。
5. 函数的可选参数、默认值、剩余参数。可选参数是「可以不传」，默认值是「不传就用这个数」，两件不是同一件事。
6. 泛型是先留一个空位。`function first<T>(xs: T[]): T | undefined` 让调用处决定 `T`。
7. `keyof`、`typeof`、索引访问，用来从已有的值反推类型，不必再手写一遍。

去 [编译选项与工程](./03-compiler-and-project.md) 的初级，记住两个开关：

- `strict` 在 **6/7 默认 true**。它打开 `strictNullChecks`、`noImplicitAny` 这一组。
- Vite 应用把 `moduleResolution` 设成 `bundler`（**≥5.0**）。它按打包器的方式解析 `import`。

最短路径就这四步：打开 `strict` → 会写联合和收窄 → 知道泛型是空位 → 配置里用 `bundler`，并且不要写 `enum`。

最常见的一个错：一报错就标成 `any`。红线没了，这段代码的补全也没了。

## 中级

这一层结束时，你能把类型和本仓库的配置接上：改别名、改 `tsconfig`、读生成出来的 SDK。

去 [和本仓库](./04-this-repo.md)。共享配置在 `packages/ts-config/`。根 `package.json` 和 `@packages/openapi` 都锁着 `typescript: ~6.0.3`。

改路径别名时要改两处，只改一处会在编辑器或打包里对不上：

- `tsconfig` 的 `paths`，值以 `./` 开头。
- `vite.config.ts` 的 `resolve.alias`。

不再写 `baseUrl`。6 把它标成弃用，7 会直接删掉。

去 [编译选项与工程](./03-compiler-and-project.md) 的中级，对着真实配置认这些项：

| 选项 | 本仓库里它在干什么 |
| --- | --- |
| `verbatimModuleSyntax`（**≥5.0**） | 类型要用 `import type`，避免被当成运行时导入 |
| `erasableSyntaxOnly`（**≥5.8**） | 禁止 `enum`、`namespace`、参数属性。这些会在运行时留下代码 |
| `noEmit` | `tsc` 只检查，不生成 JavaScript。产物交给 Vite |
| `jsx: react-jsx` | React 17 之后的新运行时，不必再手写 `import React` |
| `skipLibCheck` | 不深究依赖里 `.d.ts` 的内部错误，检查更快 |
| `isolatedModules` | 每个文件能单独编译，和 Vite 这种按文件转换的工具一致 |

检查命令是仓库根的 `pnpm typecheck`。它会跑各应用的 `tsc -b --noEmit`。

类型写到配置表、路由名这种「写代码时就定死」的值时，用 `as const satisfies`。`satisfies`（**≥4.9**）负责检查形状，`as const` 负责把 `'home'` 这种具体字符串留下来。不要写成 `as SomeType`，那会把窄类型拓宽，写错字段名也可能被按过去。

从已有函数反推类型，先用标准库：`Partial`、`Required`、`Pick`、`Omit`、`Record`、`ReturnType`、`Parameters`、`Awaited`（**≥4.5**）。自己写 `infer` 之前，先看这些有没有同名的。

什么时候沿这层往下读：改配置、加路径别名、升级依赖之前。什么时候不必：给一个已经写好的函数补一个 `number` 参数。那种改动读完类型系统的初级就可以动手。

## 高级

这一层结束时，你能判断要不要升 7，并认得读库类型时才会出现的写法。日常页面可以晚一点用，但这些点在 [6.0 与 7.0](./05-ts-6-and-7.md) 和 [类型系统](./02-type-system.md) 的高级里是讲完的，不是省略。

6（2026-03）仍是 JavaScript 编译器，改的是默认值和弃用项。7（2026-07）是 Go 原生编译器，检查结果对齐 6，速度大约是全量 `tsc` 的数倍。7.0 没有稳定的 `import 'typescript'`。需要编译器接口的工具还要和 6 并存。本仓库用 Oxlint 做检查，并且 `openapi-gen` 生成 SDK 要直接使用 6.0.3，所以不升。

升 7 之前要先在 6 里清掉弃用选项。`ignoreDeprecations` 压住的警告，到 7 会变成硬错误。`baseUrl` 就是其中一件。

读库类型或写很通用的函数时，才会碰到这些，都在类型系统那一章：

- 条件类型 `T extends U ? A : B`，以及 `infer` 把一块类型抽出来。
- 映射类型 `{ [K in keyof T]: ... }`，以及用 `as` 做 key remapping。
- 模板字面量类型，把 `'click'` 变成 `'onClick'`。
- `const` 类型参数（**≥5.0**），让传入的字面量保持窄类型。
- `.d.ts`、`declare module`、给已有模块增补字段。
- 非空断言 `!`。它是在向编译器保证「这里不是空」。真是空的时候，运行时会抛。能用 `if` 判断掉，就不要写。

写页面不用记 `--checkers`，也不用在依赖里装两份 TypeScript。要查某个写法从哪一版开始，打开时间线，不要靠猜。

## 看完你应该能

- 指出本仓库的 `tsc` 是 `typescript: ~6.0.3`，并说出先不升 7 的原因。
- 给函数参数加上类型，并说明传入错误类型会在检查期报错。
- 写出 `string | number`，用 `typeof` 分成两支再调用方法。
- 用 `as const satisfies` 保住具体字符串，而不是用 `as` 把类型拓宽。
- 加路径别名时，同时改 `tsconfig` 的 `paths` 和 Vite 的 `resolve.alias`。
- 认出 `enum` 会被 `erasableSyntaxOnly` 禁止，改用 `'on' | 'off'`。
