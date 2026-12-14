# 3. 编译选项与工程

`tsc` 读 `tsconfig.json`，按里面的选项检查文件。Vite 做的是另一件事：它把代码交给浏览器。两边的选项不要抄混。

本仓库用 `typescript: ~6.0.3`。下面凡是写「6/7 的默认」，都是没在 json 里写该项时编译器自己采用的值。本仓库实际写了哪些，见 [和本仓库](./04-this-repo.md)。

## 入门

### tsc 检查，打包器产出

应用里常见的安排是：`tsc` 只检查类型，Vite 负责产出 JavaScript。对应的选项是 `noEmit: true`。

```json
{
  "compilerOptions": {
    "strict": true,
    "noEmit": true
  }
}
```

运行 `tsc` 时，类型不对就报错，目录里不会多出一份 `.js`。页面仍由 Vite 打包。

### strict 在 6/7 默认打开

`strict` 在 **6/7 默认 true**。5.x 里没写这项时，相当于 `false`，`null` 那类检查是关的。现在写出来，是为了读配置的人一眼能看见。

```ts
function len(text: string) {
  return text.length;
}
```

`len(null)` 在 `strict` 打开时会报错。参数如果允许空，写成 `string | null`，再在函数里判断。

### 一份配置只管它 include 的文件

`include` 决定哪些文件进入这个工程。`exclude` 从里面拿掉一些路径。没写 `include` 时，编译器会收配置旁边的 TypeScript 文件，并跳过默认排除的目录。

```json
{
  "compilerOptions": { "noEmit": true, "strict": true },
  "include": ["src"],
  "exclude": ["src/**/*.test.ts"]
}
```

这里只检查 `src`，并且不把测试文件算进去。`exclude` 挡不住被别的文件 `import` 进来的模块。

## 初级

### target

`target` 决定 `tsc` 自己产出 JavaScript 时，语法降到哪一版。6/7 的默认已经靠近当前稳定的 ES，也就是紧挨着 `esnext` 的那一档，例如 ES2025。

```json
{
  "compilerOptions": {
    "target": "ESNext"
  }
}
```

Vite 应用还会再转一层，所以这里写成 `ESNext` 即可。`target` 不决定内置对象上有哪些方法，那是 `lib` 的事。

### lib

`lib` 决定类型声明里有哪些内置 API。浏览器应用需要 `DOM`。纯 Node 脚本改用 `@types/node`，并让 `lib` 停在语言和 ES 的那一组。

```json
{
  "compilerOptions": {
    "lib": ["ESNext", "DOM"]
  }
}
```

有了 `DOM`，`document` 和 `HTMLElement` 才有类型。一个不跑在浏览器里的包，加上 `DOM` 之后，会允许写出浏览器里才存在的调用。

### module

`module` 决定产物的模块格式，也影响默认的解析方式。**≥6 默认 `esnext`**。5.x 里缺省时常被推断成 `commonjs` 一类。

```json
{
  "compilerOptions": {
    "module": "ESNext"
  }
}
```

`"type": "module"` 的包按 ESM 来写 `import` / `export`。`require()` 属于 CJS。新代码把两种写法放在同一个文件里，解析规则会对不上。

### moduleResolution：node 和 bundler

`moduleResolution` 决定 `import` 怎么找文件。`bundler` 从 **5.0** 开始有，给 Vite、webpack 用：允许扩展名，按打包器的方式看 `exports`。`nodenext` 按 Node 的 ESM/CJS 规则，适合发到 npm、让 Node 直接加载的库。

```json
{
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "bundler"
  }
}
```

老的 `node`（也叫 node10）不看 `package.json` 的 `exports`。Vite 应用用 `bundler`。发 npm 的库用 `nodenext`，并且把 `module` 也设成 `NodeNext`。

### jsx

`jsx` 决定 JSX 怎么交给运行时。React 17 之后用 `react-jsx`（**≥4.1**）。组件文件就不必再写 `import React`。

```tsx
function Card(props: { title: string }) {
  return <h1>{props.title}</h1>;
}
```

```json
{
  "compilerOptions": {
    "jsx": "react-jsx"
  }
}
```

`react-jsx` 会在产物里调用 `react/jsx-runtime`。检查期能认出 `<h1>`，打包仍由 Vite 完成。

### jsxImportSource

JSX 的运行时不来自 `react` 时，用 `jsxImportSource` 指向那个包。日常页面先用 React 的默认值即可，这一项留到你换运行时时再写。

```json
{
  "compilerOptions": {
    "jsx": "react-jsx",
    "jsxImportSource": "react"
  }
}
```

写上 `"react"` 和默认相同。换成别的包名时，那个包要提供对应的 `jsx-runtime`。

### strict 的子开关

`strict: true` 会一次打开下面这些子开关。可以单独改某一项，日常保持整组打开。

| 子开关 | 打开之后 |
| --- | --- |
| `strictNullChecks` | `null` 和 `undefined` 要写进类型。**≥2.0** |
| `noImplicitAny` | 推断不出类型的参数和变量要你写上类型 |
| `strictFunctionTypes` | 函数参数按更严的方式比较 |
| `strictBindCallApply` | `bind`、`call`、`apply` 的参数要和原函数对上 |
| `strictPropertyInitialization` | 类字段要在构造里赋初值，或标成可选 |
| `noImplicitThis` | `this` 推断成 `any` 时报错 |
| `useUnknownInCatchVariables` | `catch` 的变量是 `unknown` |
| `alwaysStrict` | 每个文件按严格模式解析 |

```ts
try {
  JSON.parse('{');
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : 'bad json';
  console.log(message);
}
```

`useUnknownInCatchVariables` 打开时，`error` 是 `unknown`。先用 `instanceof Error` 收窄，再读 `message`。

### types

`types` 列出要放进全局作用域的 `@types` 包。**≥6 默认 `[]`**，不再自动收 `node_modules/@types` 里的全部包。旧行为写成 `"types": ["*"]`。

```json
{
  "compilerOptions": {
    "types": ["vite/client"]
  }
}
```

前端写 `vite/client` 之后，`import.meta.env` 才有 Vite 那套类型。Node 脚本写成 `["node"]`。这里列出来的是全局类型；普通的 `import` 仍然可以引进别的包。

### skipLibCheck

`skipLibCheck: true` 时，不深究依赖里 `.d.ts` 的内部错误。你自己的源码照常检查。

```json
{
  "compilerOptions": {
    "skipLibCheck": true
  }
}
```

依赖之间的声明偶尔互相不兼容。关掉这项，那些错误会堆在你的检查结果里，而你改不了那些文件。

## 中级

### verbatimModuleSyntax

`verbatimModuleSyntax`（**≥5.0**）要求类型导入写成 `import type`。类型擦掉之后，不该留下一句运行时的 import。

```ts
import type { User } from './user';
import { getUser } from './user';
```

`User` 只在类型里出现。`getUser` 运行时要调用。如果 `User` 只是类型，却写成 `import { User }`，擦除之后会留下一个 JavaScript 里不存在的导入。同一行可以写成 `import { type User, getUser } from './user'`。

### erasableSyntaxOnly

`erasableSyntaxOnly`（**≥5.8**）只允许能被抹掉的语法。`enum`、`namespace`、构造函数参数属性会报错。

```ts
type Status = 'on' | 'off';

function isOn(status: Status) {
  return status === 'on';
}
```

esbuild、Oxc、swc 也会转同一份 TypeScript。它们不负责把 `enum` 编成 `tsc` 那种运行时对象。只留下能擦掉的语法，检查才和产物一致。

### isolatedModules

`isolatedModules` 按「每个文件单独转译」来约束写法。Vite 就是这样转的。一个类型不能只靠跨文件的 `namespace` 合并才成立。

```ts
export type Id = string;

export function idOf(value: Id) {
  return value;
}
```

每个文件自己要能被单独转译。`const enum` 这种要在编译期跨文件替换的写法，在这个开关下也会被拒绝。

### noUncheckedIndexedAccess

打开之后，用下标或一般字符串键去读，结果会带上 `undefined`。本仓库的共享配置里没有写这项。你在确认「这一位一定有值」之前，要先判断。

```json
{
  "compilerOptions": {
    "noUncheckedIndexedAccess": true
  }
}
```

```ts
function first(names: string[]) {
  const name = names[0];
  if (name === undefined) return '';
  return name.toUpperCase();
}
```

`names[0]` 的类型是 `string | undefined`。判断过之后才调用 `toUpperCase`。

### exactOptionalPropertyTypes

打开之后，可选字段表示「可以不写」。写了就必须是声明的那个类型，不能再塞 `undefined`，除非类型里本来就写了 `undefined`。本仓库的共享配置里没有写这项。

```json
{
  "compilerOptions": {
    "exactOptionalPropertyTypes": true
  }
}
```

```ts
interface User {
  name?: string;
}

const a: User = {};
const b: User = { name: 'Ada' };
```

`a` 不写 `name` 可以通过。`{ name: undefined }` 在这个开关下会对不上，因为 `name` 的类型是 `string`，缺席和 `undefined` 被分成两件事。

### paths 与 baseUrl

`paths` 把一个前缀映射到相对配置文件的路径。值以 `./` 开头。`baseUrl` 在 6 里是弃用项，7 会删掉，配置里不再写它。

```json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

`paths` 只影响 `tsc` 和编辑器怎么找文件。Vite 还要在 `resolve.alias` 里配同一组别名，否则编辑器能跳转，页面打包时找不到模块。两边一起改，见 [和本仓库](./04-this-repo.md)。

### allowImportingTsExtensions

`allowImportingTsExtensions`（**≥5.0**）允许 `import './a.ts'`。它要和 `noEmit` 一起用，或者改成只生成声明（`emitDeclarationOnly`）。

```ts
import { hello } from './hello.ts';

export function greet() {
  return hello();
}
```

打包器认得 `./hello.ts`。`tsc` 如果还负责把文件写成 `.js`，这个扩展名会和输出文件对不上，所以必须把产出交给打包器。

### rootDir

`rootDir` 声明源码根目录。**≥6 默认是 tsconfig 所在目录 `./`**。5.x 会去推断所有输入文件的公共根。

```json
{
  "compilerOptions": {
    "rootDir": "./src"
  }
}
```

源码都在 `src/` 时写成 `"./src"`，配置旁边的脚本才不会被算进同一棵源码树。`noEmit` 打开时它不决定输出目录，只划定这棵树的边界。

### 6.0 改过的默认值

升到 **≥6.0** 时，json 里没写的选项会换成新默认。7 继承同一套。完整对照在 [版本时间线](./01-version-timeline.md)。这里列出和日常配置直接相关的几项。

| 选项 | 5.x 缺省 | **≥6.0（7 继承）** |
| --- | --- | --- |
| `strict` | `false` | `true` |
| `module` | 常被推断成 `commonjs` 一类 | `esnext` |
| `target` | 偏老 | 当前稳定 ES（紧挨着 `esnext` 的那一档，如 ES2025） |
| `types` | 自动收全部 `@types` | `[]` |
| `rootDir` | 推断公共根 | `./` |
| `noUncheckedSideEffectImports` | 关 | 开 |

```ts
import './setup';
```

`noUncheckedSideEffectImports` 打开时，`import './setup'` 必须真能解析到一个模块。解析失败会报错，而不是被当成一句可以忽略的副作用导入。

## 高级

下面几项在仓库变大、或要发布 npm 包时才用到。日常页面先用不上。你只改一个应用里的函数时，不必自己加。

### Project References 和 composite

Project References（**≥3.0**）把每个包分成自己的 `tsconfig`，再用 `references` 串起来。被引用的项目要打开 `composite`。

```json
{
  "compilerOptions": {
    "composite": true,
    "noEmit": true
  },
  "references": [{ "path": "./packages/foo" }]
}
```

`tsc` 会先看 `./packages/foo` 那一份配置，再检查当前工程。`composite` 要求这个项目的输入文件和产出边界是明确的，这样别的项目才能引用它的检查结果。

### incremental

`incremental` 把上一次检查的信息写进 `.tsbuildinfo`。下一次只重查有变化的部分。`tsBuildInfoFile` 用来指定这个文件放在哪。

```json
{
  "compilerOptions": {
    "incremental": true,
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.tsbuildinfo"
  }
}
```

缓存和源码对得上时，重复检查会少做工作。删掉缓存文件之后，下一次会做全量检查。`composite` 打开时，增量信息也会按项目保存。

### tsc -b 和打包器各做各的

`tsc -b` 是 build mode，按 `references` 的顺序检查多个项目。打包器负责把 JavaScript 交出去。两条命令回答两个问题。

```bash
tsc --noEmit
tsc -b --noEmit
```

第一行检查当前这份配置，不写 JavaScript。第二行按引用关系做检查。**≥7.0** 的原生 `tsc` 还可以加 `--checkers` 和 `--builders`，那是并行旗标，见 [6.0 与 7.0](./05-ts-6-and-7.md)。

Vite、esbuild、Oxc、swc 默认不做这份完整检查。打包通过，只说明产物能生成。类型对不对，看 `tsc`。

### 发给 Node 的库用 nodenext

要发布到 npm、让 Node 按 `package.json` 的 `exports` 加载时，用 `NodeNext`。Vite 应用的 `bundler` 和 `types: ["vite/client"]` 不要抄进这种包。

```json
{
  "compilerOptions": {
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ESNext"],
    "types": ["node"],
    "strict": true,
    "noEmit": true
  }
}
```

`module: nodenext` 从 **4.7** 起按 Node 的 ESM/CJS 规则解析。纯 Node 包的 `lib` 里不放 `DOM`。

### 旧的 export = 导入

老的 CJS 声明有时写成 `export =`。在 `nodenext` 或 `bundler` 下，Node 内置模块直接用现在的 ESM 写法。`esModuleInterop` 是给旧声明准备的互操作开关。

```ts
import fs from 'node:fs';

export function read(path: string) {
  return fs.readFileSync(path, 'utf8');
}
```

`node:fs` 按 ESM 导入。你会在旧教程里看见 `import fs = require('fs')`，那是上一套模块格式的写法。

## 看完你应该能

- 写一份带 `strict` 和 `noEmit` 的 `tsconfig`，并说明 `tsc` 不会因此生成 `.js`。
- 把 `moduleResolution` 设为 `bundler`，把 React 的 `jsx` 设为 `react-jsx`。
- 说出 `strict` 会打开 `strictNullChecks`、`noImplicitAny`、`useUnknownInCatchVariables`。
- 把只作类型用的名字改成 `import type`。
- 给 `@/*` 写一条以 `./src/*` 开头的 `paths`，并记得 Vite 的 `resolve.alias` 也要改。
- 说明 `erasableSyntaxOnly` 打开时，`enum` 会被拒绝。
- 说明 `tsc -b` 负责按工程检查，Vite 负责把页面交出去。
