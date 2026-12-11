# TypeScript

给会一点 JavaScript 的人补类型和编译选项。本仓库的 `tsc` 是 **`typescript: ~6.0.3`**（JavaScript 编译器，带编译器接口）。7.x 是 Go 原生编译器，稳定版还没有 `import 'typescript'` 这套接口，`@hey-api/openapi-ts` 用不上，所以先不升。

官方：[typescriptlang.org](https://www.typescriptlang.org/) · [7.0 公告](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [6.0 公告](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/)

## 怎么读

| 顺序 | 文档 | 版本基线 |
| --- | --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) | 1 → **7.0** |
| 2 | [类型系统](./02-type-system.md) | 基础全程；`satisfies` **≥4.9** |
| 3 | [编译选项与工程](./03-compiler-and-project.md) | `strict`；`bundler` **≥5.0**；6/7 新默认 |
| 4 | [和本仓库](./04-this-repo.md) | 6.0.3 + Vite |
| 5 | [6.0 与 7.0](./05-ts-6-and-7.md) | **6 = 默认值过渡；7 = 原生编译器** |

下面四层是阅读顺序。每一层只要求你会一件事，并指到对应的章。

## 入门

这一层只要会：给参数写上类型，并记住本仓库用 **6.0.3**。

类型在检查的时候起作用。打包进浏览器的仍是 JavaScript。先看 [类型系统](./02-type-system.md) 开头的小函数。再看 [版本时间线](./01-version-timeline.md) 开头那张表里 **6.0** 那一行，确认我们锁的是 `~6.0.3`。

```ts
function hi(name: string) {
  return 'hi ' + name;
}

hi('Ada');
```

结果：`hi('Ada')` 得到字符串 `hi Ada`。`name` 如果换成数字，编辑器会标红。

这一层可以不管泛型、`tsconfig` 的细项、6 和 7 的差别。表里 1.0 到 5.9 的每一行，现在不必背。

## 初级

这一层只要会每天写函数时用到的类型，以及两个会改变报错的开关。

去 [类型系统](./02-type-system.md) 的「初级」：联合类型、可选字段、用 `typeof` 把范围变小。去 [编译选项与工程](./03-compiler-and-project.md) 的「初级」：`strict` 在 **6/7 默认 true**；Vite 应用把 `moduleResolution` 设成 `bundler`（**≥5.0**）。

最短路径就这四步：打开 `strict` → 会写联合 → 知道泛型是「先留一个空位」→ 配置里用 `bundler`，并且不要写 `enum`。

这一层可以不管 Project References、`--checkers`、条件类型。只改一个函数的参数时，读完第 2 章的初级就可以动手。

最常见的一个错：一报错就标成 `any`。红线没了，这段代码的类型也没了。

## 中级

这一层只要会把类型和本仓库的配置接上。你要改别名、改 `tsconfig`、或接生成出来的 SDK 时再读。

去 [和本仓库](./04-this-repo.md)。共享配置在 `packages/ts-config/`。根 `package.json` 和 `@packages/openapi` 都锁着 `typescript: ~6.0.3`。别名 `@` 要改两处：`tsconfig` 的 `paths`，以及 `vite.config.ts` 的 `resolve.alias`。`paths` 的值以 `./` 开头。不再写 `baseUrl`。

去 [编译选项与工程](./03-compiler-and-project.md) 的「中级」看一份能照着对的编译选项。类型导入写成 `import type`（`verbatimModuleSyntax`，**≥5.0**）。`erasableSyntaxOnly`（**≥5.8**）会禁止 `enum`。`noEmit` 打开时，`tsc` 只检查，不生成 JavaScript。

检查命令是仓库根的 `pnpm typecheck`。它会跑各应用的 `tsc -b --noEmit`。

什么时候沿这层往下读：改配置、加路径别名、升级依赖之前。什么时候别用：给一个已经写好的函数补一个 `number` 参数。那种改动不必先把工程章读完。

## 高级

这一层只要知道 6 和 7 各改了什么，避免误升版本。去 [6.0 与 7.0](./05-ts-6-and-7.md)，再回头看 [版本时间线](./01-version-timeline.md) 里 6.0 和 7.0 那两行。

6（2026-03）仍是 JavaScript 编译器，改的是默认值和弃用项。7（2026-07）是 Go 原生编译器，检查结果对齐 6。7.0 没有稳定的编译器接口。需要 `typescript-eslint` 这类工具时，7 还要和 6 并存。本仓库用 Oxlint，并且 `@hey-api/openapi-ts` 要直接使用 6.0.3，所以不升。

升 7 之前要先在 6 里清掉弃用选项。`ignoreDeprecations` 压住的警告，到 7 会变成硬错误。

现在用不上也没关系。写页面不用记 `--checkers`，也不用在依赖里装两份 TypeScript。

## 看完你应该能

- 指出本仓库的 `tsc` 是 `typescript: ~6.0.3`，并说出先不升 7 的原因。
- 按上面的表打开 [类型系统](./02-type-system.md)，给函数参数加上类型。
- 写出一个 `string | number`，并用 `typeof` 分成两支。
- 加路径别名时，同时改 `tsconfig` 的 `paths` 和 Vite 的 `resolve.alias`。
- 要查「某个写法从哪一版开始」时，打开 [版本时间线](./01-version-timeline.md)，而不是靠猜。
