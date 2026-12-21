# 2. 配置与本仓库

根脚本 `pnpm format` 就是 `oxfmt`。配置在仓库根的 `.oxfmtrc.json`。它和 Prettier 用同一套键名。Oxlint 不负责这些键。CSS 用 Stylelint，命令是 `pnpm lint:style`。格式化管排版，检查管对错。保存时只跑这一个格式化器。

## 入门

### 它管怎么排

空格、换行、引号、分号、尾逗号、一行大约多长，以及 Markdown 段落折不折行，都在重印时决定。

```js
const user = { name: 'Ada' };
```

### 它不管对不对

未使用变量、`==`、hooks、类型，格式化前后一样，交给 `pnpm lint`。

```js
const name = 'Ada';
```

### 默认就是写回

oxfmt 的默认模式是 `--write`，所以根脚本写成 `oxfmt` 就会改文件。

```bash
pnpm format
```

### 显式加上 --write 结果相同

`pnpm exec oxfmt --write` 和 `pnpm format` 都按 `.oxfmtrc.json` 重排当前工作区里会处理的文件。

```bash
pnpm exec oxfmt --write
```

### 先列差异再写也行

`oxfmt --list-different` 只打印将会变化的路径，不写回。

```bash
oxfmt --list-different
```

## 初级

### printWidth 是 120

文件里写的是 120，大约超过 120 列就换行，Prettier 的默认 80 不要再改回来，否则大量换行会进 diff。

```js
const label =
  user.firstName + ' ' + user.lastName + ' ' + user.title + ' ' + user.team;
```

### tabWidth 是 2

一层缩进两个空格。

```js
function greet() {
  return 'hi';
}
```

### semi 是 true

句末补上分号。

```js
const ready = true;
```

### singleQuote 是 true

`"Ada"` 收成 `'Ada'`，JSON 文件仍是双引号，因为 JSON 语法要求双引号。

```js
const user = { name: 'Ada' };
```

### trailingComma 是 all

多行对象、多行数组、多行参数的最后一项后面有逗号，和 Prettier 3 的默认相同。

```js
const user = {
  name: 'Ada',
  role: 'dev',
};
```

### endOfLine 是 lf

换行收成 LF，CRLF 的文件格式化一次，整份换行都会进 diff。

```json
{ "endOfLine": "lf" }
```

### proseWrap 是 never

Markdown 段落不按 `printWidth` 折开，Prettier 默认的 `preserve` 以文件里的 `never` 为准。

```json
{ "proseWrap": "never" }
```

### arrowParens 没写在文件里

没写的键走 Prettier 的默认，`arrowParens` 默认 `always`，单个参数的箭头函数也加括号。

```js
const id = (user) => user.id;
```

### bracketSpacing 也没写

Prettier 默认 true，花括号内侧留空格，打出来是 `{ name: 'Ada' }`。

```js
const user = { name: 'Ada' };
```

### 最常见的一次大 diff 是引号

原来的双引号会整文件换成单引号，先跑格式化，再看逻辑 diff。

```bash
pnpm format
```

## 中级

### 根配置把忽略、行宽和覆盖放在一起

`ignorePatterns` 的 `"/dist"` 让构建输出不参与格式化，下面是文件里的核心键，数字以文件为准。

```json
{
  "ignorePatterns": ["/dist"],
  "tabWidth": 2,
  "endOfLine": "lf",
  "printWidth": 120,
  "proseWrap": "never",
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all"
}
```

### JSON5 用 overrides 改少数文件

`files` 是 `["*.json5"]`，`options` 里 `quoteProps` 是 `"preserve"`，`singleQuote` 是 true，键上原来的引号保持不动，字符串仍用单引号。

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

### overrides 只改命中的文件

`*.json5` 以外仍用上面的 `semi`、`singleQuote`、`printWidth`，普通 `.json` 继续双引号。

```json5
{
  name: 'blog',
}
```

### 和另外两个工具的分工

Oxfmt 管怎么排，Oxlint 管对不对，Stylelint 管 CSS/SCSS，三条命令各跑各的。

```bash
pnpm format
pnpm lint
pnpm lint:style
```

### 用一个文件把分工走通

把某行写成双引号、不写分号，运行 `pnpm format`，这行会变成单引号和分号，换行是 LF。

```js
const user = { name: 'Ada' };
```

### 格式化不会修未使用变量

接着运行 `pnpm lint`，文件里若还有未使用变量，Oxlint 仍会警告，退出码在只有警告时是 0。

```bash
pnpm lint
```

### 检查也不会把引号改回去

`.oxlintrc.json` 里写了 `eol-last`，当前这版 Oxlint 不会因为文件末尾少了换行而失败，换行风格以 Oxfmt 的 `endOfLine: "lf"` 为准。

```json
{ "endOfLine": "lf" }
```

### 保存也只写一次

改一个空格再保存，只有 Oxfmt 写文件，若保存后变成单引号，紧接着又被改回双引号，说明还有第二个格式化器，或检查里仍开着引号规则。

```json
{ "editor.formatOnSave": true }
```

### 根上不要再装 Prettier

devDependencies 里是 `oxfmt ^0.42.0`，Prettier 扩展 `esbenp.prettier-vscode` 不要和 Oxfmt 同时 format on save。

```bash
pnpm format
```

### 提交钩子跑的是检查

`.husky/pre-commit` 执行 lint-staged，JS/TS 变更触发 `pnpm lint`，排版要自己 `pnpm format`，或靠保存时的那一个格式化器。

```bash
pnpm format
```

### 用 -c 可以指到这份配置

默认会找 `.oxfmtrc.json`，要固定文件时加 `--config`。

```bash
pnpm exec oxfmt --write -c .oxfmtrc.json
```

## 高级

### ignorePatterns 已经写了 /dist

构建产物不重排，业务源码不要写进这个数组。

```json
{ "ignorePatterns": ["/dist"] }
```

### 默认还会读 .gitignore 和 .prettierignore

帮助说明：没有 `--ignore-path` 时，使用当前目录的这两份文件，锁文件和依赖目录因此通常不会被重排。

```bash
pnpm exec oxfmt --ignore-path .gitignore --ignore-path .prettierignore
```

### node_modules 默认跳过

要格式化依赖里的代码才加 `--with-node-modules`，本仓库的 `pnpm format` 没有这个参数。

```bash
pnpm exec oxfmt --help
```

### --check 失败只说明排版没对齐

输出列出路径，退出码不是 0，并且不会把文件写回去，Oxlint 过不过要另看 `pnpm lint`。

```bash
oxfmt --check
```

### 流水线不要跑 pnpm format

`pnpm format` 会改工作区，CI 直接调用 `oxfmt --check`，根 `package.json` 没有名为 format 检查的脚本。

```bash
oxfmt --check
```

### --list-different 适合本地对一眼

名单里出现 `src` 下的文件，就再跑 `pnpm format` 写回，`dist` 出现在名单里，就要回头看 `ignorePatterns`。

```bash
oxfmt --list-different
```

### --migrate prettier 生成配置

它从 Prettier 配置写出 `.oxfmtrc.json`，本仓库文件已经手写好，含 `proseWrap` 和 JSON5 的 `overrides`，不必再跑。

```bash
oxfmt --migrate prettier
```

### 某一段可以不重排

Oxfmt 认 Prettier 的忽略注释，紧接着的节点保持手写排版。

```js
// prettier-ignore
const matrix = [
  1, 0, 0,
  0, 1, 0,
];
```

### 标准输入要带文件名

`--stdin-filepath` 告诉它按哪种语言解析从管道进来的内容，编辑器格式化选区时会用到。

```bash
pnpm exec oxfmt --stdin-filepath src/main.ts
```

### 0.x 升级后看一次 diff

默认值以后还可能变，升级 `oxfmt` 后跑 `pnpm format`，确认 diff 只剩边角，再提交。

```bash
pnpm exec oxfmt --version
```

### quoteProps 只在 JSON5 覆盖里改了

普通 JS 没写这个键，按 Prettier 默认 `as-needed`，不必加引号的键会去掉引号，JSON5 那一组是 `preserve`。

```js
const user = { name: 'Ada' };
```

### pnpm format 只读根上的 .oxfmtrc.json

同一组键写进 `.prettierrc` 也不会被这条脚本读取，键名和 Prettier 相同，生效的是仓库根这一份。

```json
{
  "printWidth": 120,
  "tabWidth": 2,
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "endOfLine": "lf"
}
```

### 可以只格式化点名的文件

命令后面写路径时，oxfmt 只重排这些文件，方便对着一份 diff 看引号和分号。

```bash
pnpm exec oxfmt --write src/main.ts
```

## 看完你应该能

- 跑 `pnpm format`，看到单引号、分号、多行尾逗号、两个空格的缩进和 LF
- 按文件说出 `printWidth` 120、`tabWidth` 2、`semi` true、`singleQuote` true、`trailingComma` all、`endOfLine` lf、`proseWrap` never
- 指出 `arrowParens` 和 `bracketSpacing` 没写在文件里，因此沿用 Prettier 默认
- 说明 CSS 走 `pnpm lint:style`，检查走 `pnpm lint`，保存时只有 Oxfmt
- 指出 JSON5 的 `overrides` 只影响 `*.json5`，`/dist` 被 `ignorePatterns` 排除
- 用 `oxfmt --check` 让未格式化的文件失败，并且不同时再跑 Prettier
