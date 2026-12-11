# 2. 配置与本仓库

根脚本 `pnpm format` 就是 `oxfmt`。配置在仓库根的 `.oxfmtrc.json`。它和 Prettier 用同一套键名。Oxlint 不负责这些键。CSS 用 Stylelint，命令是 `pnpm lint:style`。

## 入门

它管怎么排：空格、换行、引号、分号、尾逗号、一行大约多长。Markdown 是否被折行也归它。

它不管对不对：未使用变量、`==`、hooks、类型。那些是 Oxlint 或 ESLint。`.css` / `.scss` 的写法它也不包办。

```bash
pnpm format
```

命令按 `.oxfmtrc.json` 把文件写回。oxfmt 的默认模式就是 `--write`，所以脚本里不必再加这个参数。

## 初级

下面几个键就是每天的结果。取值以本仓库文件为准。

```js
const user = { name: "Ada" };
```

`singleQuote: true` 把 `"Ada"` 收成 `'Ada'`。

```js
const ready = true
```

`semi: true` 在句末补上分号。

```js
const user = {
  name: 'Ada',
  role: 'dev',
};
```

`trailingComma: "all"` 给多行对象、多行数组、多行参数的最后一项加逗号。`tabWidth: 2` 是两个空格。

```js
const label =
  user.firstName + ' ' + user.lastName + ' ' + user.title + ' ' + user.team;
```

`printWidth: 120` 大约超过 120 列就换行。`endOfLine: "lf"` 把换行收成 LF。

`proseWrap: "never"` 不把 Markdown 的段落按行宽折开。博客和文档不会因为格式化被拆成很多短行。

最常见的一次大 diff 是引号。原来的双引号会整文件换成单引号。先跑格式化，再看逻辑 diff。换行若是 CRLF，同样会整文件变动，因为这里锁了 `lf`。

## 中级

本仓库根配置的核心就是这些值。`ignorePatterns` 里的 `/dist` 让构建输出不参与格式化：

```json
{
  "ignorePatterns": ["/dist"],
  "printWidth": 120,
  "tabWidth": 2,
  "endOfLine": "lf",
  "proseWrap": "never",
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all"
}
```

键名按 Prettier 记。没写的键走 Prettier 的默认，例如 `arrowParens` 默认 `always`，单个参数的箭头函数也加括号。

和另外两个工具的分工：

| 工具 | 职责 |
| --- | --- |
| Oxfmt / Prettier | 怎么排版 |
| Oxlint / ESLint | 对不对、坑不坑 |
| Stylelint | CSS/SCSS |

什么时候用 Oxfmt：改 JS、TS、JSON、Markdown 的排版，包括保存和 `pnpm format`。

什么时候不要两个都开：

- 根 devDependencies 没有 prettier。不要再装一个，让保存时写两遍。
- ESLint 若还开着 `indent`、`quotes`、`semi`，用 `eslint-config-prettier` 关掉。本仓库应用检查是 Oxlint，不要在 `.oxlintrc.json` 里再加一套引号和分号。`.oxlintrc.json` 里虽然写了 `eol-last`，当前 Oxlint 并不会因为少了末尾换行而失败，换行仍以这份 Oxfmt 为准。
- CSS 继续 `pnpm lint:style`。Oxfmt 不代替 Stylelint。
- Cursor / VS Code 只指定一个 defaultFormatter。本仓库用 Oxfmt 扩展或把默认格式化器指到 Oxfmt。Prettier 扩展 `esbenp.prettier-vscode` 不要同时 format on save。

从 Prettier 迁的做法：把 `.prettierrc` 的字段抄进 `.oxfmtrc.json`，跑一次 `pnpm format`，看 diff 是否只剩注释折行和边角语法。然后删除 Prettier 依赖。若已经没有 ESLint 格式规则，再删 `eslint-config-prettier`。本仓库已经完成：`format` 是 oxfmt，根上没有 prettier。

用一个文件把分工走通。把某行写成双引号、不写分号，运行 `pnpm format`。这行会变成单引号和分号，换行是 LF。接着运行 `pnpm lint`。文件里若还有未使用变量，Oxlint 仍会警告。格式化不会修「变量没用到」，检查也不会把引号改回去。

保存也按这个边界试一次。改一个空格再保存，只有 Oxfmt 写文件。若保存后变成单引号，紧接着又被改回双引号，说明还有第二个格式化器，或 lint 里仍开着引号规则。关掉多余的那一个，再保存一次，结果应保持稳定。

`printWidth` 不要来回改。从 80 改到 120 会让许多换行消失，diff 很大，行为不变。本仓库已经是 120。

## 高级

同一份配置可以用 `overrides` 按 glob 改少数文件。本仓库只对 JSON5 开了例外：键上原来的引号保持不动（`quoteProps: "preserve"`），字符串仍用单引号。

```json
{
  "overrides": [
    {
      "files": ["*.json5"],
      "options": {
        "quoteProps": "preserve",
        "singleQuote": true
      }
    }
  ]
}
```

普通 JS 不必抄这段。没有 JSON5 时，用不上也没关系。

`overrides` 只改命中的文件。`*.json5` 以外仍用上面的 `semi`、`singleQuote`、`printWidth`。想确认某文件吃到哪一组，改一处引号再跑 `pnpm format`，看只有 JSON5 的字符串变成单引号即可。

普通 `.json` 仍是双引号。JSON 语法要求双引号，`singleQuote` 作用在 JS 和 TS 上，不会把 `.json` 收成单引号。

忽略还有两条路。配置里的 `ignorePatterns` 已经写了 `/dist`。没有另外指定忽略文件时，oxfmt 还会读当前目录的 `.gitignore` 和 `.prettierignore`。锁文件、依赖目录因此通常不会被重排。要临时看某个路径，再加 `--ignore-path`。

CI 只检查、不写文件：

```bash
oxfmt --check
```

有文件不符合配置时，输出会列出路径，退出码不是 0，并且不会把文件写回去。本地用 `pnpm format` 写回，流水线用 `--check`。也可以用 `oxfmt --list-different` 只列文件名。本仓库的 `package.json` 没有单独的 format 检查脚本，要把失败接进 CI 时直接调用 `oxfmt --check`。

`--check` 变绿只说明排版对齐，不说明 Oxlint 通过。两条都要留：格式失败看 oxfmt 的退出码，对错失败看 `pnpm lint`。不要把 `pnpm format` 放进 CI 去写文件，那会在流水线里改工作区。

`oxfmt --migrate prettier` 能从 Prettier 配置生成 `.oxfmtrc.json`。本仓库文件已经写好，不必再跑。0.x 的默认值以后还可能变，升级后看一次 diff 即可。

## 看完你应该能

- 跑 `pnpm format`，看到单引号、分号、多行尾逗号和 LF
- 改 `.oxfmtrc.json` 里的 `printWidth` 或 `proseWrap`，再说一次 format 看 diff
- 说明 CSS 走 `pnpm lint:style`，检查走 `pnpm lint`，保存时只有 Oxfmt
- 指出 JSON5 的 `overrides` 只影响 `*.json5`
- 用 `oxfmt --check` 让未格式化的提交在 CI 里失败
