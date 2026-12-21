# 4. 本仓库的 TypeScript

根 `package.json` 把 TypeScript 锁在 **`typescript: ~6.0.3`**，并用 `pnpm.overrides` 把整份工作区也锁在这一支。`@packages/openapi` 的 `devDependencies` 同样是 `~6.0.3`。这仍是 JavaScript 版的 `tsc`，带 `import 'typescript'`。7.x 是 Go 原生编译器，稳定版还没有这套接口，`@hey-api/openapi-ts` 用不上，所以不升。

共享配置在 `packages/ts-config/`。下面按文件里真实写着的项来说。含义见 [编译选项与工程](./03-compiler-and-project.md)。6 和 7 的差别见 [6.0 与 7.0](./05-ts-6-and-7.md)。

## 入门

### 版本写在两处，覆盖写在根上

安装之后得到的是 6.0.3 这一支，不是 7 的原生二进制。

```json
{
  "devDependencies": {
    "typescript": "~6.0.3"
  },
  "pnpm": {
    "overrides": {
      "typescript": "~6.0.3"
    }
  }
}
```

`~6.0.3` 只允许 6.0 的补丁号往上走。`overrides` 让工作区里别的包也用这一支。

### 共享包按场景拆成四份 json

`@packages/ts-config` 的 `exports` 把入口指到不同文件。应用用 `extends` 接上，再补自己的 `paths` 和 `include`。

| 入口 | 文件 | 给谁用 |
| --- | --- | --- |
| `@packages/ts-config` 和 `@packages/ts-config/frontend` | `tsconfig.frontend.json` | Vite / React 应用 |
| `@packages/ts-config/base` | `tsconfig.base.json` | 只作另外三份的父配置 |
| `@packages/ts-config/backend` | `tsconfig.backend.json` | Deno / Fetch 后端 |
| `@packages/ts-config/backend-node` | `tsconfig.backend-node.json` | 纯 Node |
| `@packages/ts-config/common` | `common.d.ts` | 全局类型，不是编译选项 |

`tsconfig.base.json` 不含 `lib`、`types`、`jsx`。应用不要直接 `extends` 这一份。包说明写在 `packages/ts-config/README.md`。

### 前端应用这样接上

blog、login、admin、agent、skill、resume、utils 的 `tsconfig.json` 都继承前端这份，并写上自己的 `@/*`。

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

检查规则用仓库统一的那份。`@/*` 只在这个应用里指向它自己的 `src`。`vite.config.ts` 和 `types.d.ts` 也纳入检查。

## 初级

`tsconfig.base.json` 里每一项都是显式写上的。你写页面时按这些值来。

### target 和 module 都是 ESNext

源码按当前的 ESM 写 `import` / `export`。Vite 打包时还会再降一层，blog 的 `build.target` 是 `es2015`，那是打包器的事。

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext"
  }
}
```

`module` 和 `target` 都写在 base 里。前端、Deno 后端跟着这份走。纯 Node 那一份会把 `module` 改成 `NodeNext`。

### moduleResolution 是 bundler

`import` 按打包器的方式找文件。这是 **≥5.0** 的选项。

```json
{
  "compilerOptions": {
    "moduleResolution": "bundler"
  }
}
```

`tsconfig.backend-node.json` 把它改成 `NodeNext`，和那里的 `module` 成对。Vite 应用保持 `bundler`。

### allowImportingTsExtensions 打开

源码里可以写 `import './a.ts'`。base 同时开着 `noEmit`，所以这项成立。

```ts
import { hello } from './hello.ts';
```

后端的 Deno 文件用这种带扩展名的导入。前端组件多用无扩展名的路径，两种在 `bundler` 下都可以检查。

### verbatimModuleSyntax 打开

类型必须 `import type`。只在类型位置出现的名字，擦掉之后不会留下运行时导入。

```ts
import type { Props } from './card';

function show(props: Props) {
  return props.title;
}
```

生成出来的 SDK 类型也按这个写。从 `@packages/openapi` 拿类型时，类型专用入口用 `import type`。

### erasableSyntaxOnly 打开

不要写 `enum`、`namespace`、构造函数参数属性。这项从 **≥5.8** 开始有。状态用字面量联合。

```ts
type Status = 'on' | 'off';
```

类的字段写在类体里。`constructor(public name: string)` 这种参数属性过不了检查。

### noEmit 打开

`tsc` 只检查，不写 JavaScript。页面由 Vite 交出去。

```json
{
  "compilerOptions": {
    "noEmit": true
  }
}
```

应用的 `typecheck` 脚本是 `tsc -b --noEmit`。`noEmit` 已经在配置里，脚本上再写一次 `--noEmit`，是把「不要产出」写在命令上。

### strict 打开

`null`、漏写的类型、对不上的函数参数都会报错。6/7 的默认也是 `true`，这里仍然写出来。

```ts
type Props = { title: string };

function Card(props: Props) {
  return props.title;
}
```

调用 `Card` 时少了 `title` 就会报错。组件的 props 用 `type` 或 `interface` 写在参数上，不必包一层 `React.FC`。

### noUncheckedSideEffectImports 打开

只有副作用的导入必须真能解析到一个模块。

```ts
import './setup';
```

路径写错会在检查期报错。6 的默认也是开，base 里仍然写了 `true`。

### skipLibCheck 打开

不深挖依赖声明文件内部的错误。你自己的 `src` 照常检查。

```json
{
  "compilerOptions": {
    "skipLibCheck": true
  }
}
```

依赖之间的 `.d.ts` 偶尔互相不兼容。这项让那些错误留在依赖里。

### useDefineForClassFields 和 moduleDetection

`useDefineForClassFields: true` 时，类字段用「定义字段」的语义，和现代 JavaScript 一致。`moduleDetection: "force"` 时，每个文件都当成模块，哪怕它还没有 `import` 或 `export`。

```json
{
  "compilerOptions": {
    "useDefineForClassFields": true,
    "moduleDetection": "force"
  }
}
```

文件被当成模块之后，顶层的 `var` 不会泄漏成全局变量。

### 未使用的局部变量不是错误

`noUnusedLocals` 和 `noUnusedParameters` 都写成 `false`。没用到的参数和局部变量，检查不会因此失败。

```json
{
  "compilerOptions": {
    "noUnusedLocals": false,
    "noUnusedParameters": false
  }
}
```

这两项是显式关掉的。想靠检查清掉未使用的名字时，再改成 `true`，然后跑 `pnpm typecheck` 看哪些文件要补。

### switch 不允许漏掉 break

`noFallthroughCasesInSwitch: true`。一个 `case` 如果还会落到下一个 `case`，必须写明。

```ts
function text(status: 'on' | 'off') {
  switch (status) {
    case 'on':
      return '开';
    case 'off':
      return '关';
  }
}
```

每个分支都 `return`，不会落到下一个。中间故意继续执行时，要在那个 `case` 末尾加上注释 `// falls through`，检查才放行。

### 增量信息的路径写了，incremental 没写

base 把缓存文件的位置定在 `./node_modules/.tmp/tsconfig.app.tsbuildinfo`。json 里没有 `"incremental"`，也没有 `"composite"`。

```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.app.tsbuildinfo"
  }
}
```

这是缓存文件该放的路径。日常改类型时，你仍然跑 `pnpm typecheck`，不必自己去碰这个文件。

## 中级

### 前端再加 lib、types 和 jsx

`tsconfig.frontend.json` 继承 base，补上浏览器需要的三项。

```json
{
  "extends": "./tsconfig.base.json",
  "compilerOptions": {
    "lib": ["ESNext", "DOM"],
    "types": ["vite/client"],
    "jsx": "react-jsx"
  }
}
```

`lib` 里有 `DOM`，`document` 才有类型。`types` 只有 `vite/client`，`import.meta.env` 用 Vite 那套全局类型。`jsx` 是 `react-jsx`，组件文件不必 `import React`。

### Deno 后端把全局类型清空

`backend/api-server` 和 `backend/bot-server` 继承 `@packages/ts-config/backend`。

```json
{
  "extends": "./tsconfig.base.json",
  "compilerOptions": {
    "lib": ["ESNext", "DOM"],
    "types": []
  }
}
```

`types: []` 避免把 Node 的全局类型灌进来。`Request` 和 `Response` 来自 `DOM` 这套 lib。这两个包的 `include` 是 `src/**/*.ts` 和 `src/**/*.d.ts`。

### 纯 Node 改用 NodeNext

`packages/micro-app-cli` 继承 `@packages/ts-config/backend-node`，并允许检查 `.mjs`。

```json
{
  "extends": "./tsconfig.base.json",
  "compilerOptions": {
    "lib": ["ESNext"],
    "types": ["node"],
    "module": "NodeNext",
    "moduleResolution": "NodeNext"
  }
}
```

`lib` 里没有 `DOM`。`types` 是 `node`。这个包自己的 `tsconfig` 又写了 `allowJs: true`、`checkJs: false`，`include` 是 `src/**/*.mjs` 和 `bin/**/*.mjs`。

### 仓库根的 tsconfig 只覆盖 scripts

根上的 `tsconfig.json` 也 `extends` 前端这份，然后把模块和类型改成 Node，用来看 `scripts/**/*.js`。

```json
{
  "extends": "@packages/ts-config",
  "compilerOptions": {
    "allowJs": true,
    "checkJs": false,
    "lib": ["ESNext"],
    "types": ["node"],
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "noEmit": true
  },
  "include": ["scripts/**/*.js"],
  "exclude": ["node_modules", "dist"]
}
```

`checkJs` 是 `false`，这些脚本不会按 TypeScript 的严格程度逐行报错。`allowJs` 让它们能被放进工程。`main` 应用同样开了 `allowJs: true` 和 `checkJs: false`，并多收了 `public/**/*.js`。

### 别名要改 tsconfig，也要改 Vite

`paths` 的值以 `./` 开头。这些 json 里都没有 `baseUrl`。

```json
{
  "compilerOptions": {
    "paths": { "@/*": ["./src/*"] }
  }
}
```

Vite 不读 `paths`。blog 的 `vite.config.ts` 里，`resolve.alias` 是这样两行：

```ts
alias: {
  '@': path.resolve(__dirname, 'src'),
  '@style-config': path.resolve(__dirname, '../../packages/style-config/scss'),
}
```

`@` 和 `paths` 的 `@/*` 指向同一个 `src`。`@style-config` 只在 Vite 里，因为那是 scss 目录，`tsc` 不检查样式路径，所以 `tsconfig` 的 `paths` 里没有它。你新增一个给 TypeScript 用的前缀时，两处都要加，目标都落到同一目录。

### 全局变量在 common.d.ts

各前端应用的 `types.d.ts` 只有一行：`import '@packages/ts-config/common'`。`common.d.ts` 用声明合并补上这些名字：

```ts
interface ImportMetaEnv {
  readonly VITE_DEPLOY_TAG?: string;
  readonly VITE_API_SERVER_BASE?: string;
}
```

同一文件里还有 `Window` 上的 `VITE_ARK_API_KEY?`，以及一个全局的 `VITE_ARK_API_KEY: string | undefined`。`ImportMeta.env` 指向 `ImportMetaEnv`。要加一个新的 `VITE_` 变量，改这个 `common.d.ts`，应用的 `types.d.ts` 不用每个都再写一遍。

### 能收窄就收窄

查询结果可能是 `null` 时，先用 `if` 把空值排除。`as` 留在你确实比编译器知道得更多的那一行。

```ts
function textOf(el: HTMLElement | null) {
  if (!el) return '';
  return el.innerText;
}
```

判断过不是 `null` 之后再读 `innerText`。

### 生成的 SDK 用自己的 tsconfig

`@packages/openapi` 不继承 `@packages/ts-config`。它的 `tsconfig.json` 自己写了 `target: ES2022`、`module: ESNext`、`moduleResolution: bundler`、`strict`、`skipLibCheck`、`noEmit`、`lib: ["ES2022", "DOM"]`、`types: ["node"]`。`include` 是 `openapi.config.ts` 和 `gen/**/*.ts`。

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "types": ["node"]
  }
}
```

这份配置没有 `verbatimModuleSyntax`，也没有 `erasableSyntaxOnly`。生成命令是包里的 `openapi-gen -c ./openapi.config.ts`。仓库根的 `pnpm generate` 会通过 turbo 跑到这个包。调用生成结果时沿着生成的类型写。字段对不上时，回到 `api/*.yaml` 重新生成。

### 检查命令是 pnpm typecheck

在仓库根执行 `pnpm typecheck`。根脚本是：

```json
{
  "scripts": {
    "typecheck": "turbo run typecheck --filter=./apps/console/* --filter=@packages/openapi"
  }
}
```

它会跑各应用的 `tsc -b --noEmit`，以及 `@packages/openapi` 的 `tsc -p tsconfig.json --noEmit`。过滤条件是站点微前端和这个包，不含 `wechat`、`office`。`backend/api-server`、`backend/bot-server` 不在这条命令里。

打包成功只说明 Vite 把 JavaScript 交出去了。类型对不对，看这条命令。blog 的 `build` 会在 `vite build` 之前再跑一次 `tsc -b`。

## 高级

日常页面先用不上这一层。你先不要改版本号，也不要给共享配置加 `baseUrl`。

### 停在 6.0.3 是因为编译器接口

7.0 没有稳定的 `import 'typescript'`。`@hey-api/openapi-ts` 还要这套接口。7.1 才计划另一套新的 API。官方那种「`typescript` 指向 6、另装一个 7 的 `tsc`」的并存方式，这里不采用。细节见 [6.0 与 7.0](./05-ts-6-and-7.md)。

```json
{
  "devDependencies": {
    "typescript": "~6.0.3"
  }
}
```

根上的 `overrides` 也是 `~6.0.3`。改一行版本号，工作区仍会被覆盖回 6.0 这一支，除非连 `overrides` 一起改。现在不要改。

### paths 已经按「不写 baseUrl」写好

6 把 `baseUrl` 标成弃用，7 会删掉。本仓库的 `paths` 以 `./` 开头，json 里搜不到 `baseUrl`。

```json
{
  "compilerOptions": {
    "paths": { "@/*": ["./src/*"] }
  }
}
```

把 `baseUrl` 加回去，6 里是弃用警告。新别名继续写 `./` 开头的目标。

### 这些 tsconfig 没有 references

各应用的 `typecheck` 写的是 `tsc -b --noEmit`。当前这些 json 里没有 `references`，也没有 `composite`。`-b` 在这里就是各应用自己的检查命令，没有串起一份项目引用图。

```bash
pnpm typecheck
```

要加 Project References 时，先读 [编译选项与工程](./03-compiler-and-project.md) 里 `composite` 那一节，再改对应的 json。现在的页面开发不用加。

### Deno.serve 的声明在后端的 .d.ts

`backend/api-server/src/deno-globals.d.ts` 和 `backend/bot-server/src/deno-globals.d.ts` 用 `declare namespace Deno` 补了最小运行时。`serve` 有两重载：只传处理函数，或先传 `{ port?, hostname? }` 再传处理函数。

```ts
Deno.serve(handler);
Deno.serve({ port }, handler);
```

`bot-server` 的入口用的是第二种。`api-server` 的入口用的是第一种。`bot-server` 的声明里还有 `Deno.cron` 和 `Deno.env.get`。前端应用的 `lib` 里没有这些名字，在 `apps/` 里写组件时碰不到这份声明。

### 共享配置里没有的开关

base 和三份场景文件都没有写 `noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`、`jsxImportSource`、`rootDir`、`incremental`。下标读出来的类型按默认，不自动带 `undefined`。可选字段仍按 `strict` 那套，允许用 `undefined` 去赋。JSX 运行时就是 `react-jsx` 的 React。

```json
{
  "compilerOptions": {
    "jsx": "react-jsx",
    "strict": true
  }
}
```

要打开下标的 `undefined` 检查，在应用自己的 `compilerOptions` 里加 `noUncheckedIndexedAccess`，然后跑 `pnpm typecheck` 看影响面。共享的 base 先保持现在这样。

## 看完你应该能

- 在根 `package.json` 里找到 `typescript: ~6.0.3` 和同样的 `pnpm.overrides`。
- 指出前端 `extends` 的是 `@packages/ts-config`，它指向 `tsconfig.frontend.json`。
- 用 `type` 写一个组件的 props，参数上直接读字段。
- 给 `@/*` 配好以 `./src/*` 开头的 `paths`，并在 Vite 的 `resolve.alias` 里把 `@` 指到同一个 `src`。
- 在仓库根跑 `pnpm typecheck`，知道它会走到各应用的 `tsc -b --noEmit` 和 openapi 的 `tsc -p`。
- 说出 `enum` 会被 `erasableSyntaxOnly` 拒绝，配置里不写 `baseUrl`。
