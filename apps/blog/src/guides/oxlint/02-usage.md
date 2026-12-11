# 2. 配置与本仓库

各 app 一份 `.oxlintrc.json`，例如 `apps/main/.oxlintrc.json`。内容目前一样。根上 `pnpm lint` 经 turbo 调到各 app 的 `lint` 脚本，脚本里是 oxlint。排版不要写在这里，用 `pnpm format`（oxfmt）。

## 入门

它管会写错的代码：没用到的变量、不该出现的 `console`、给 `const` 重新赋值，以及你在 `rules` 里点成 error 的那些名字。

它不管怎么排版。引号、分号、行宽、文件末尾用 LF，交给 Oxfmt。保存时只跑这一个格式化器。

```bash
pnpm oxlint
```

有 error 时退出码不是 0。只有 warning 时命令成功，终端仍会把警告打出来。

## 初级

规则三档和 ESLint 一样：`off`、`warn`、`error`。本仓库把下面两条设成 warn。默认的 correctness 还会再带上一批「明显写错」的规则，例如 `no-const-assign`、`no-debugger`，级别也多半是 warn。

```js
const name = 'Ada';
```

`eslint/no-unused-vars`：输出写成 `eslint(no-unused-vars)`，`name` 没有任何读取。

```js
console.log(user);
```

`no-console`：本仓库是 warn。帮助文本会建议删掉这句。命令不会因此失败。

```js
const name = 1;
name = 2;
```

`no-const-assign`：`const` 被重新赋值。这是 correctness 里的一条，配置文件不必再写一遍也会出现。

```js
debugger;
```

`no-debugger`：这句会留到构建结果里，默认作为警告。

最常见的是未使用变量。故意不用的参数改成 `_` 开头。输出里写着 unused variables should start with a `_`。只有警告、退出码是 0 时，检查算通过。别把它当成命令失败。

`--fix` 能修的让它修。各 app 的 `lint` 脚本多数已经带了 `--fix`（resume 的脚本是不带 `--fix` 的 `oxlint`）。能自动修的是规则允许的那一点，不是把文件重新排版。

## 中级

本仓库各 app 的配置就是这一份：

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": [],
  "categories": {},
  "rules": {
    "no-console": "warn",
    "no-empty-sequence": "error",
    "eol-last": "error",
    "eslint/no-unused-vars": "warn"
  },
  "globals": {},
  "ignorePatterns": []
}
```

`$schema` 只给编辑器提示。`rules` 里点名的级别盖过类别的默认。`eslint/no-unused-vars` 就是输出里的 `eslint(no-unused-vars)`。`no-console` 是 warn，所以留着 `console.log` 时 `pnpm lint` 不会失败。

`plugins` 一旦写出来，就替换默认插件列表，空数组表示不用那一批内置插件。命令行帮助里，typescript、unicorn、oxc 默认是开的；写成 `[]` 之后按这份空列表来。核心 correctness 还在，所以你仍看得到未使用变量。要 hooks，把 `"react"` 放进数组。React 插件默认关闭，打开后是 `exhaustive-deps` 的一个子集，和 `eslint-plugin-react-hooks` 不是逐条相同。1.x 字段还在变，以当前版本文档为准。规则表在 [oxc linter rules](https://oxc.rs/docs/guide/usage/linter/rules.html)。从 ESLint 迁过来时，先保持 correctness，再按红了的规则名一条条对。

`categories` 空对象表示不在这里改整组开关。帮助里的组有 correctness、suspicious、pedantic、perf、style、restriction、nursery。`style` 偏写法，容易和格式化重叠。本仓库没有把 `style` 打开。`eol-last` 和 `no-empty-sequence` 写在 `rules` 里，当前这版 Oxlint 不会按这两个名字报错：文件末尾没有换行时命令仍是 0；`foo, bar;` 报的是 `no-unused-expressions` 警告，不是 `no-empty-sequence` 错误。换行、引号、分号、缩进交给 `pnpm format`。每天终端里稳定出现的是 `no-console` 和 `no-unused-vars` 这类警告。

TypeScript 走 Oxc 的解析，不必再装 `@typescript-eslint/parser`。按类型信息的规则仍可能弱于 `typescript-eslint` 的 type-checked。本仓库这份文件没有开类型检查。

什么时候用 Oxlint：React 项目的日常对错，以及 monorepo 要快。本仓库就是这个选择。

什么时候不要两套一起开：

- 不要为了同一批 `no-unused-vars` 再跑一份 ESLint。ESLint 留给 Ox 还没有的插件和公司自定义规则。
- 不要让 Oxlint 和 Oxfmt 同时管引号、分号、缩进。保存时只启动 Oxfmt。
- `pnpm oxlint --fix` 和 `pnpm format` 是两件事。前者改规则允许的代码，后者重排版。

根命令 `pnpm lint` 等于 `turbo run lint --filter=./apps/*`。提交前，`.lintstagedrc.mjs` 里 JS/TS 的变更会触发 `pnpm lint`。turbo 的 lint 不接受文件参数，所以那里用函数丢掉 lint-staged 传入的文件列表，一次把各 app 扫完。单次要快，才用这个 Rust 实现。同一份配置里，CSS 变更还会再跑 `pnpm lint:style`。样式规则不归 Oxlint。

读一条输出看三处：规则名（例如 `eslint(no-unused-vars)`）、文件和行号、下面的 help。help 是修改建议。警告那一行以 `!` 开头时，退出码仍可以是 0。错误那一行以 `x` 开头时，退出码不是 0。先改 error，再决定这次提交要不要把 warn 也清掉。

想核对空的 `plugins` 之后还开着哪些规则，可以只打印生效配置、不跑检查：

```bash
pnpm exec oxlint --print-config -c .oxlintrc.json src
```

在对应的 app 目录执行。输出很长时，先找 `no-console` 和 `no-unused-vars`。打印结果里的名字可能不带 `eslint/` 前缀，和源文件里的 `eslint/no-unused-vars` 是同一条。配置里的 `eol-last`、`no-empty-sequence` 如果打印结果里没有，就说明这条名字当前没生效，不要靠它们做门禁。看懂仓库即可，不必把每一条都改掉。

`eqeqeq` 这类名字和 ESLint 相同。设成 `error` 之后，出现 `==` 会让 `pnpm lint` 失败。设成 `warn` 则只提示。本仓库点名的 `no-console` 和未使用变量是 warn，所以只有它们时，门禁仍然通过。

## 高级

生成代码不要和手写代码一起报。当前各 app 的 `ignorePatterns` 是空数组。要忽略 OpenAPI 的 `gen/` 时再写 glob，路径相对这份配置文件：

```json
{
  "ignorePatterns": ["**/gen/**", "dist/**"]
}
```

能关一条就不要关整个插件。例如只想放过 `no-console`，把那一条改成 `off`，不要把 `plugins` 拿去凑数。

CI 里的失败有两种。规则写成 `error` 时，出现一次，`pnpm lint` 就非 0。规则是 `warn` 时，本仓库这条脚本仍然成功。希望警告也失败，再加阈值：

```bash
pnpm oxlint --max-warnings 0
```

超过 0 条警告就退出码非 0。配置里也可以写 `options.maxWarnings`，和这个参数同一件事。本仓库的 `pnpm lint` 没加。你只想先看警告的话，保持现状即可，现在用不上也没关系。

自定义规则：稳定的做法仍是 ESLint 插件。Oxlint 1.57 有实验字段 `jsPlugins`，可以指向本地或 npm 上的 ESLint 插件，文档写明 alpha，不保证跟版本兼容。本仓库没写这个字段。公司规范还在 ESLint 里时，继续用 ESLint，不要把 alpha 当正式门禁。

```json
{
  "rules": {
    "eqeqeq": "error"
  }
}
```

这是「让某一条在 CI 里失败」的最小改法：级别用 `error`。`==` 出现时命令非 0。不需要这条时不必加。

升级次版本后若突然变红，先看 Oxlint 的 changelog，再决定改代码还是在 `rules` 里调整级别。不要为了消红把整个 correctness 关掉。

## 看完你应该能

- 跑 `pnpm oxlint`，分清只有 warn 时退出码是 0
- 改掉一个未使用变量，或把参数改成 `_` 开头
- 读完各 app 那份 13 行配置，说清 `plugins: []` 会换掉默认插件
- 用 `pnpm format` 管排版，不在 Oxlint 里再开引号和分号
- 需要时再写 `ignorePatterns`，或给 CI 加上 `--max-warnings 0`
