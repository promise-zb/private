# 5. TypeScript 6.0 与 7.0

**6.0（2026-03）** 仍是 JavaScript 实现的编译器。这一版用来改默认值、扔掉旧选项。类型系统和 5.9 仍是同源的。

**7.0（2026-07）** 是同一套类型逻辑的 Go 原生移植。预览包曾经叫 `@typescript/native-preview`。7 不是一套新的类型语法。能干净通过 6.0、并且打开 `stableTypeOrdering`、又不设置 `ignoreDeprecations` 的代码，到 7.0 里应按同样的结果通过。

本仓库停在 `~6.0.3`。原因见 [和本仓库](./04-this-repo.md)：`@hey-api/openapi-ts` 还要 `import 'typescript'`。

## 入门

你现在要会的只有一句：我们用 6，类型写法不用为 7 重学。联合、泛型、`satisfies` 在两边是同一套。

6 改的是「没写某个选项时，编译器替你假定什么」。7 改的是「谁来跑这个检查」：从 Node 里的 JavaScript，换成 Go 写的原生程序。检查结果对齐 6.0。编辑器那边走 LSP。

本仓库的依赖保持这样：

```json
{
  "devDependencies": {
    "typescript": "~6.0.3"
  }
}
```

结果：工作区里的 `tsc` 还是 `node` 跑的 JavaScript 编译器，带编译器接口。它不是 7 的原生可执行文件。

这一层可以不管 `--checkers`、`tsc6`、以及 VS Code 的 TS 7 扩展。先不要把版本改成 `typescript@^7`。

## 初级

就算你不打算升级，6 的新默认也会解释「为什么这份配置要写得这么明」。下面四件是日常会撞上的。

`strict` 在 6/7 默认 true。5.x 里靠「没写就等于 false」放过的 `null`，现在会报错。

```ts
function len(text: string) {
  return text.length;
}
```

这是在干什么：参数只接受字符串；`len(null)` 在 6 的默认检查里会失败。

`types` 默认变成空数组。全局类型不再从 `node_modules/@types` 自动灌进来。旧行为要写 `"types": ["*"]`。本仓库的前端写的是 Vite 那一个。

```json
{
  "compilerOptions": {
    "types": ["vite/client"]
  }
}
```

这是在干什么：只把 Vite 客户端的全局名字加进检查；不写的话，6 不会替你把 `@types` 全收进来。

`rootDir` 默认变成 tsconfig 所在的目录 `./`。源码在子目录时要写明，避免把同级的其他文件算进工程。

```json
{
  "compilerOptions": {
    "rootDir": "./src"
  }
}
```

这是在干什么：声明源码根就是 `./src`，不再用 6 那个「配置文件所在目录」的默认值。

别名不再靠 `baseUrl`。6 弃用它，7 删除它。`paths` 的目标以 `./` 开头。

```json
{
  "compilerOptions": {
    "paths": { "@/*": ["./src/*"] }
  }
}
```

这是在干什么：把 `@/` 映射到当前配置旁边的 `src`，并且不写已经弃用的 `baseUrl`。

同一版里，`module` 的默认成了 `esnext`，不再经常被推断成 `commonjs`。`target` 默认是当前稳定的 ES，也就是紧挨着 `esnext` 的那一档，例如 ES2025。`noUncheckedSideEffectImports` 默认打开。`libReplacement` 默认关掉。`stableTypeOrdering` 默认打开，而且 **7 不能关**。这些和「怎么写一个函数」无关，但会在你打开旧项目时一下子冒出新报错。

最常见的一个错：写上 `"ignoreDeprecations": "6.0"`，警告消失，就当作已经升级完成。被压住的选项在 **7.0 会变成硬错误**。要修掉弃用项，而不是把警告藏起来。

## 中级

真的要把一个 5.x 工程升上去时，顺序是固定的：先到 6，把警告清完，确认没设 `ignoreDeprecations`，并让 `stableTypeOrdering` 保持打开。官方建议不要从 5 直接跳到 7。7 会把 6 弃用的 compiler flag 变成错误。

语言知识点不用重学。你要改的是配置：显式写出 `strict`，把用到的全局 `@types` 列进 `types`，源码在子目录就写 `"rootDir": "./src"`，删掉 6 已经弃用的旗标。默认值对照表在 [版本时间线](./01-version-timeline.md)。

打开旧的 `tsconfig` 时，按这个顺序看：

- 有 `"ignoreDeprecations": "6.0"` 就先删掉，让警告重新出现，再逐条改掉对应选项。
- 有 `baseUrl` 就删掉，把 `paths` 改成以 `./` 开头。本仓库已经是这样。
- `types` 没写时，6 会当成 `[]`。前端写上 `vite/client`。Node 脚本写上 `node`。不要为了恢复旧行为就写 `"*"`，除非你确定需要全部全局类型。
- `strict` 没写时，6 会当成 `true`。新的红线在 6 里改完，再考虑 7。

`stableTypeOrdering` 让同一处类型打印出来的成员顺序保持稳定。7 不能关掉它。如果有脚本在比较错误信息里的类型文本，升 7 之前先在 6 里打开它看一遍。普通业务代码不用为它改写法。

有的仓库升 7 是为了速度，可是 eslint、Vue、Svelte、Angular 的语言工具还要 6 的 JavaScript API。官方的过渡是把两份装在一起：

```json
{
  "devDependencies": {
    "@typescript/native": "npm:typescript@^7.0.2",
    "typescript": "npm:@typescript/typescript6@^6.0.2"
  }
}
```

这是在干什么：`@typescript/native` 提供 7 的原生 `tsc`；名为 `typescript` 的包实际装的是 6，让 `import 'typescript'` 和 `tsc6` 仍指向 JavaScript 编译器。

什么时候用：工具链离不开 6 的编程接口，同时又想用 7 来跑命令行检查。**7.1** 计划另给一套新 API，和现在这套不是同一个，所以 7.0 不能单装一份就覆盖所有工具。

什么时候别用：本仓库。我们让 `typescript` 这个名字就指向 `~6.0.3`，不拆成两份。`@hey-api/openapi-ts` 直接使用这份 6.0.3。Oxlint 负责 JS/TS 的 lint，这里不跑 typescript-eslint 的 type-aware 规则，所以「eslint 还要 6」这一条比 Vue 单文件组件的仓库轻。即便如此，生成 SDK 的工具仍要编译器接口，版本就停在 6。

装 7 的命令是 `pnpm add -D typescript@^7`。那样做之后，工作区里的 `tsc` 会变成原生可执行文件，不再是 `node tsc.js`。编辑器方面，VS Code 有 TS 7 专用扩展，以各编辑器自己的文档为准。本仓库不要执行这条安装。

## 高级

7 快在实现，不在语法。现在用不上也没关系。官方在 vscode、sentry 那类仓库上，全量 `tsc` 大约是 **8–12 倍**。内存往往略降。编辑器从打开文件到第一条红线，也会快一个数量级。解析、检查、产出可以并行。`tsc -b` 可以多个项目一起建。`--watch` 换了文件监视（Parcel watcher 的 Go 移植），大的 `node_modules` 上更省。

并行靠三个旗标。默认已经有并行，不必第一天就改。

| 旗标 | 作用 | 注意 |
| --- | --- | --- |
| `--checkers N` | 类型检查 worker，默认 **4** | 加大会变快，也更吃内存；结果偶尔和顺序有关时，把 N 固定住 |
| `--builders N` | `tsc --build` 同时建几个 project | 会被工程之间的依赖卡住；和 checkers **相乘** |
| `--singleThreaded` | 全部改成单线程 | 用来对比 6、调试，或在小机器的 CI 上限制核数 |

```bash
tsc --checkers 4 --builders 4
```

这是在干什么：4 个检查 worker，再乘上 4 路项目构建；理论上检查器会很多，笔记本和小的 CI 不要这样开。

速度变了，命令的分工没变。`tsc --noEmit` 仍然只检查。`tsc -b` 仍然按 project references 走。你在 6 里用的这些名字，到 7 还在，只是多了上面的并行旗标。

esbuild、Oxc、swc 做的是转译和打包，默认不做完整的类型检查。7 仍然是会完整检查的 `tsc`，只是实现从 JavaScript 换成了 Go，用来补「检查太慢，所以大家只在 CI 里跑 tsc」这个缺口。

Vite 8 的生产构建照样用 Oxc/Rolldown 产出 JavaScript。`pnpm typecheck` 仍应跑 `tsc`，不论那份 `tsc` 是 5、6 还是 7。打包通过，不能代替类型检查。

## 看完你应该能

- 用一句话说清：6 改默认值，7 把同一套检查换成 Go 实现。
- 列出升到 6 时要写明的三件事：`strict`、`types`、源码在子目录时的 `rootDir`。
- 说明 `"ignoreDeprecations": "6.0"` 只是暂时压警告，这些选项在 7 里会变成错误。
- 读懂「`typescript` 指向 6、另装 7」那段依赖，并说明本仓库为什么保持 `~6.0.3` 单份安装。
- 说出页面打包和 `pnpm typecheck` 是两条线，打包器不代替 `tsc`。
