# 4. 本仓库的 TypeScript

根 `package.json` 和 `@packages/openapi` 都把 TypeScript 锁在 **`typescript: ~6.0.3`**。这仍是 JavaScript 版的 `tsc`，带 `import 'typescript'` 这套编译器接口。共享配置在 `packages/ts-config/`。`@hey-api/openapi-ts` 直接使用这一份 6.0.3。

## 入门

你在应用里写的 `tsconfig.json` 不用从头配。它继承 `packages/ts-config/`，再补上这个应用自己的别名。例如 blog 的配置是 `extends: "@packages/ts-config"`。

已经显式打开的有 `strict`、`module: ESNext`、`noUncheckedSideEffectImports`。别名只用 `paths`，值写成 `./src/*`。6 把 `baseUrl` 标成弃用，7 会直接删掉，所以这里不再写。

锁版本的那一行是：

```json
{
  "devDependencies": {
    "typescript": "~6.0.3"
  }
}
```

结果：安装之后得到的是 6.0.3 这一支 JavaScript 编译器，不是 7 的原生二进制。类型规则按 6 来，工具也能 `import 'typescript'`。

这一层可以不管 `Deno.serve` 的声明、两份 TypeScript 怎么并存、以及 7 的 `--checkers`。先知道配置从共享文件来，版本不要自己改到 7。

## 初级

每天写页面，按下面的约定就和仓库一致。`packages/ts-config/tsconfig.base.json` 里已经打开的开关，决定了你能写什么。

| 选项 | 这里的值 | 你写代码时意味着 |
| --- | --- | --- |
| `target` / `module` | `ESNext` | 按当前的 ESM 来写 `import` / `export` |
| `moduleResolution` | `bundler`（**≥5.0**） | 交给 Vite 那种打包器来找文件 |
| `allowImportingTsExtensions` | `true` | 源码里可以写 `import './a.ts'` |
| `verbatimModuleSyntax` | `true` | 类型必须 `import type` |
| `erasableSyntaxOnly` | `true`（**≥5.8**） | 不要 `enum`、`namespace`、构造函数参数属性 |
| `noEmit` | `true` | `tsc` 只检查 |
| `strict` | `true` | `null` 和漏写字段会报错 |
| `noUncheckedSideEffectImports` | `true` | `import './setup'` 这种路径必须真能解析 |
| `skipLibCheck` | `true` | 不深挖依赖声明文件内部的错误 |

前端那一份再加浏览器需要的三项：`lib` 是 `ESNext` 和 `DOM`，`types` 是 `["vite/client"]`，`jsx` 是 `react-jsx`（React **≥17** 的新运行时，组件不必 `import React`）。

组件的 props 用 `type` 或 `interface` 写在参数上。

```ts
type Props = { title: string };

function Card(props: Props) {
  return props.title;
}
```

这是在干什么：调用 `Card` 时少了 `title` 就会报错；不必包一层 `React.FC`。

生成出来的 SDK 已经是 TypeScript。从 `@packages/openapi` 拿类型，直接当作参数和返回值。不要再包一层 `any`，也不要手写一套平行的字段。

```ts
import type { Props } from './card';

function show(props: Props) {
  return props.title;
}
```

这是在干什么：`Props` 只在类型位置出现，所以整行用 `import type`；这是 `verbatimModuleSyntax` 打开后的日常写法。

能收窄就收窄。`as` 只留在你确实比编译器知道得更多的那一行，例如某个 DOM API 的返回值。查询结果可能是 `null` 时，先用 `if` 把空值排除。

```ts
function textOf(el: HTMLElement | null) {
  if (!el) return '';
  return el.innerText;
}
```

这是在干什么：判断过不是 `null` 之后再读 `innerText`，避免使用 `el!` 或 `as HTMLElement`。

路径别名在应用自己的 `tsconfig` 里写，值以 `./` 开头：

```json
{
  "compilerOptions": {
    "paths": { "@/*": ["./src/*"] }
  }
}
```

这是在干什么：让 `@/组件` 指向当前应用的 `./src/组件`；这里不写 `baseUrl`。

最常见的一个错：`paths` 改了，`vite.config.ts` 里的 `resolve.alias` 没改。编辑器能跳进去，页面一跑就找不到模块。两处要一起改。

## 中级

一个应用真正接上共享配置时，长得像 blog 这样：继承仓库的基线，只追加自己的别名，并把入口范围圈在这个应用里。

```json
{
  "extends": "@packages/ts-config",
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["src", "vite.config.ts", "types.d.ts"]
}
```

这是在干什么：检查规则用仓库统一的那份；`@/*` 只在这个应用里指向它自己的 `src`；`vite.config.ts` 也纳入检查。

Vite 不读 `paths`。blog 的 `vite.config.ts` 里，`resolve.alias` 把 `@` 指到 `path.resolve(__dirname, 'src')`。你新增一个别名时，`tsconfig` 的键和 Vite 的键要是同一个前缀，目标都要落到同一目录。只改其中一处，类型检查和页面会各认各的。

改完到仓库根执行 `pnpm typecheck`。根脚本用 turbo 跑各应用以及 `@packages/openapi` 的 typecheck。应用脚本本身是 `tsc -b --noEmit`。

打包成功只说明打包器把 JavaScript 交出去了。类型对不对，看这条命令。`noEmit` 已经打开，它不会往 `dist` 里写一份重复的编译结果。

什么时候用这套接法：新页面、新别名、或者你在怀疑「编辑器红了但页面还能开」。什么时候别用：同一个目录里的文件，用相对路径 `./card` 就够，不必为了一次引用去加别名。也不要把 `baseUrl` 加回配置。6 会警告，7 会直接不认。

`@packages/openapi` 的依赖同样是 `~6.0.3`。生成步骤用的 `@hey-api/openapi-ts` 就吃这份编译器接口。调用生成结果时，沿着生成的类型往下写。发现字段对不上，回到 API 的描述重新生成，而不是在调用处改成 `any`。

## 高级

本仓库停在 6.0.3，是工具链的决定，不是类型不够用。现在用不上也没关系，你先不要改版本号。

第一，不升 7。7.0 没有稳定的 `import 'typescript'`。`@hey-api/openapi-ts` 的稳定版还要这套接口。7.1 才计划另一套新的 API，和现在不是同一个。官方那种「`typescript` 指向 6、另装一个 7 的 `tsc`」的并存方式，这里不采用。

第二，别名已经按 7 的规则写好了：没有 `baseUrl`，`paths` 以 `./` 开头。把 `baseUrl` 加回去，6 里是弃用警告，7 里会被删掉。

第三，后端有一处 `Deno.serve` 的声明，补的是「选项在前、处理函数在后」这一重载。前端页面碰不到它。你在 `apps/` 里写组件时，可以当没看见。

```ts
Deno.serve({ port }, handler);
```

这是在干什么：先传监听选项，再传处理函数；这是仓库里补过的那一种调用顺序。

和 6、7 的默认值、并行旗标有关的说明在 [6.0 与 7.0](./05-ts-6-and-7.md)。真要改编译选项的含义，先看 [编译选项与工程](./03-compiler-and-project.md)。

## 看完你应该能

- 在根 `package.json` 里找到 `typescript: ~6.0.3`，并说出 `@packages/openapi` 用的是同一支。
- 指出共享配置在 `packages/ts-config/`，应用用 `extends` 接上它。
- 用 `type` 写一个组件的 props，参数直接解构或读取字段，不写 `React.FC`。
- 给 `@/*` 配好 `paths`，并在 Vite 的 `resolve.alias` 里指到同一个 `src`。
- 在仓库根跑 `pnpm typecheck`，知道它会走到各应用的 `tsc -b --noEmit`。
