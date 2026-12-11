# 3. 编译选项与工程

`tsc` 读 `tsconfig.json`，按里面的选项检查你的文件。Vite 做的是另一件事：它负责把代码交出去给浏览器。两边要分开看。

## 入门

应用工程里最常见的安排是：`tsc` 只检查类型，打包器负责产出 JavaScript。对应的选项是 **`noEmit: true`**。没有这个选项时，`tsc` 还会试着自己生成 `.js`。

```json
{
  "compilerOptions": {
    "strict": true,
    "noEmit": true
  }
}
```

结果：运行 `tsc` 时，类型不对就报错，目录里不会多出一份 `.js`。页面仍由 Vite 打包。

`strict` 在 **6/7 默认就是 true**。5.x 必须自己写 `"strict": true`，否则 `null` 那类检查是关的。现在写出来，是为了读配置的人一眼能看见。

`lib` 决定内置类型里有什么，例如 `ESNext` 和 `DOM`。浏览器应用需要 DOM。纯 Node 脚本改用 `@types/node`，不要把 DOM 类型塞进一个不跑在浏览器里的包。

这一层可以不管路径别名、Project References、`--checkers`，也可以不管 `nodenext`。先记住：检查和打包是两条命令。

## 初级

每天会碰到的选项就这一组。6 改过默认值，所以表里标了「不写的时候现在是什么」。

| 选项 | 建议 | 说明 |
| --- | --- | --- |
| `strict` | 开 | **≥6.0 默认 true**；5.x 必须自己写 `"strict": true` |
| `target` | `ESNext` 或当前稳定 ES | 6/7 默认已是较新 ES；Vite 还会再处理 |
| `module` | `ESNext` | **≥6 默认 `esnext`** |
| `moduleResolution` | 应用用 **`bundler` ≥5.0**；发 npm 的库看 `nodenext` | 决定 `import` 怎么找文件 |
| `jsx` | React 用 `react-jsx` **≥4.1** | 配合 React 17 的新运行时 |
| `skipLibCheck` | 开 | 不深究依赖里 `.d.ts` 的内部错误 |
| `isolatedModules` | Vite 按「每个文件单独转译」来理解 | 不能靠 `namespace` 把名字连到另一个文件 |
| `noEmit` | Vite 应用开 | 只检查，不写出 JavaScript |
| `types` | 把要用的 `@types` 写清楚 | **≥6 默认 `[]`，不再自动灌入全部 `@types`** |
| `rootDir` | 源码在 `src/` 就写 `"./src"` | **≥6 默认是 tsconfig 所在目录** |

React 应用里，模块和 JSX 常常一起写：

```json
{
  "compilerOptions": {
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx"
  }
}
```

这是在干什么：按现代的 ESM 解析模块，并把 JSX 交给 React 17 之后的新运行时，组件文件就不必再 `import React`。

`bundler`（**≥5.0**）是给 Vite、webpack 用的。它允许你在导入路径里写扩展名，也不按 Node 那套导出字段去卡。要发布到 npm、让 Node 直接加载的库，用 `nodenext`（`module: nodenext` 从 **4.7** 起）。

类型和值要分开导入。`verbatimModuleSyntax`（**≥5.0**）会检查这件事。

```ts
import type { User } from './user';
import { getUser } from './user';
```

这是在干什么：`User` 只在类型里出现，所以用 `import type`；`getUser` 运行时真的要调用，所以用普通导入。

如果 `User` 只是类型，却写成 `import { User }`，类型擦掉之后会留下一句运行时的 import。那个导出在 JavaScript 里并不存在，跑起来就会失败。同一行混写也可以：`import { type User, getUser } from './user'`。

**≥6** 时，`types` 默认是空数组。用到的全局类型必须自己列出。以前的行为相当于 `"types": ["*"]`，会把 `node_modules/@types` 全部收进来。

```json
{
  "compilerOptions": {
    "types": ["vite/client"]
  }
}
```

这是在干什么：告诉编译器只带上 Vite 的全局类型，这样 `import.meta.env` 这类名字才有类型。

还有一个 6 起默认打开的检查：`noUncheckedSideEffectImports`。

```ts
import './setup';
```

这是在干什么：这个文件被当成只有副作用的导入；6 会确认它真的能解析到一个模块。

`rootDir` 也变了。6 起默认是 `tsconfig.json` 所在的目录（`./`）。源码如果都在 `src/`，写成 `"rootDir": "./src"`，旁边的脚本才不会被算进同一棵源码树。`target` 在 6/7 默认已经靠近当前稳定的 ES（紧挨着 `esnext` 的那一档，例如 ES2025）。Vite 之后还会再转一层，所以应用里写成 `ESNext` 即可。

最常见的一个错：类型只用普通 `import` 引进来。`verbatimModuleSyntax` 打开后，检查失败；就算检查被跳过，擦除类型后运行时也会留下一句非法导入。

## 中级

真正开一个 Vite + React 应用时，把初级那些选项放进同一份 `tsconfig`。再加本仓库会打开的三项：类型导入必须分开、禁止擦不掉的语法、允许在源码里写 `.ts` 扩展名。

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "allowImportingTsExtensions": true,
    "types": ["vite/client"],
    "paths": { "@/*": ["./src/*"] }
  }
}
```

这是在干什么：`tsc` 按 Vite 的方式检查这棵源码，不写出 JavaScript；`@/*` 指向 `./src/*`。

`allowImportingTsExtensions`（**≥5.0**）允许 `import './a.ts'`。打包器认得这个路径。`tsc` 自己要是还负责生成 `.js`，就不能这么写，所以它必须和 `noEmit` 一起用，或者改成只生成声明文件（`emitDeclarationOnly`）。

`erasableSyntaxOnly`（**≥5.8**）只留下能被抹掉的语法。`enum`、`namespace`、构造函数的参数属性都会报错。原因是 esbuild、Oxc、swc 也会转同一份 TypeScript。它们不负责把 `enum` 编成 `tsc` 那种运行时对象。只让一种工具做「会留下代码的语法」，检查才和产物一致。

`paths` 的值写成 `./src/*` 这种以 `./` 开头的路径。**不要再写 `baseUrl`。** 6 把它标成弃用，**7.0 已经删掉**。`paths` 只影响 `tsc` 和编辑器怎么找文件。Vite 还要在 `resolve.alias` 里配一份同样的别名，否则编辑器能跳转，页面打包时找不到模块。细节见 [和本仓库](./04-this-repo.md)。

什么时候用这份配置：浏览器里的 Vite 应用，类型检查交给 `tsc`，产物交给打包器。什么时候别用：要发到 npm、让 Node 按 ESM/CJS 规则加载的库。那种包用 `nodenext`，不要抄 `bundler`，也不要写 `types: ["vite/client"]`。纯 Node 包不要加 `DOM`。源码在子目录时，再补一行 `"rootDir": "./src"`。

`"type": "module"` 的包，`.ts` 按 ESM 来想。`require()` 属于 CJS。新代码不要混在同一个文件里。

## 高级

仓库变大以后，会把每个包分成自己的 `tsconfig`，再用引用串起来。这是 Project References（**≥3.0**）。现在用不上也没关系。你只改一个应用里的函数时，不必自己加。

```json
{
  "references": [{ "path": "./packages/foo" }]
}
```

这是在干什么：告诉 `tsc`，当前工程依赖 `./packages/foo` 那一份配置；子项目要打开 `composite`。

本仓库用 `tsc -b`（build mode）做各应用的 typecheck。`-b` 会按引用的顺序检查。日常命令是这些：

```bash
tsc --noEmit
tsc -b
tsc -b --pretty false
```

第一行只检查、不产出。第二行按 references 构建检查信息。第三行关掉彩色，方便日志里阅读。

**≥7.0** 的原生 `tsc` 还有并行旗标：`--checkers 8` 提高类型检查的 worker 数（默认 4，更吃内存），`tsc -b --builders 2` 让多个项目同时建，`--singleThreaded` 则全部改回单线程，用来和 6 对比，或限制 CI 的核数。`--builders` 和 `--checkers` 会相乘，笔记本上不要开得很大。本仓库还在 6，这些旗标现在用不上也没关系。

老的 CJS 库有时用 `export =` 导出。那种声明要写成 `import fs = require('fs')`，或打开 `esModuleInterop`。新代码在 `nodenext` 或 `bundler` 下直接写：

```ts
import fs from 'node:fs';
```

这是在干什么：按现在的 ESM 写法导入 Node 内置模块。你会在旧教程里看见 `require`，知道它属于上一套模块格式就行。

## 看完你应该能

- 写一份带 `strict` 和 `noEmit` 的 `tsconfig`，并说明 `tsc` 不会因此生成 `.js`。
- 把 `moduleResolution` 设为 `bundler`，把 React 的 `jsx` 设为 `react-jsx`。
- 把只作类型用的名字改成 `import type`。
- 给 `@/*` 写一条以 `./src/*` 开头的 `paths`，并记得 Vite 的 `resolve.alias` 也要改。
- 说明 `erasableSyntaxOnly` 打开时，`enum` 会被拒绝。
