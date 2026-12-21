# Oxfmt

**定位：** Oxc 家族的格式化。配置和 Prettier 高度同形，速度按原生实现来。本仓库根依赖 `oxfmt ^0.42.0`，根脚本 `pnpm format`，配置是仓库根的 `.oxfmtrc.json`。

文档：[oxc.rs](https://oxc.rs/) 的 formatter 章节（随发版更新）。

**怎么读**

| | 文档 |
| --- | --- |
| 1 | [版本](./01-version-timeline.md) |
| 2 | [配置与本仓库](./02-usage.md) |

格式化管排版。Oxlint 管对错。CSS 用 Stylelint（`pnpm lint:style`）。保存时只跑这一个格式化器。

## 入门

### 它重印排版

空格、换行、引号、分号、尾逗号按 `.oxfmtrc.json` 打成同一副样子，逻辑不变。

```js
const user = { name: 'Ada', role: 'dev' };
```

### 对错仍是 Oxlint 的事

没用到的变量、`==`、hooks，格式化跑完还在，接着看 `pnpm lint`。

```bash
pnpm lint
```

### pnpm format 就是 oxfmt

根脚本没有再加参数，oxfmt 的默认模式是 `--write`，会把文件写回去。

```bash
pnpm format
```

### 版本落在 ^0.42.0

`pnpm exec oxfmt --version` 对上根 devDependencies 里的 `oxfmt: ^0.42.0`。

```bash
pnpm exec oxfmt --version
```

### 保存时只绑定它

编辑器的 format on save 只指向 Oxfmt，Prettier 扩展不要同时在保存时写文件。

```json
{
  "editor.formatOnSave": true
}
```

## 初级

### 双引号会收成单引号

`singleQuote: true` 把 `"Ada"` 打成 `'Ada'`。

```js
const user = { name: 'Ada' };
```

### 句末会补上分号

`semi: true` 给语句加上分号。

```js
const ready = true;
```

### 多行的最后一项带着逗号

`trailingComma: "all"` 作用在多行对象、多行数组、多行参数上。

```js
const user = {
  name: 'Ada',
  role: 'dev',
};
```

### 大约超过 120 列就换行

文件里的 `printWidth` 是 120，`tabWidth` 是 2。

```js
const label =
  user.firstName + ' ' + user.lastName + ' ' + user.title + ' ' + user.team;
```

### 换行收成 LF

`endOfLine` 是 `lf`，原来的 CRLF 会在一次格式化里整文件换成 LF。

```json
{ "endOfLine": "lf" }
```

## 中级

### 核心键和 Prettier 同名

数字以根上的 `.oxfmtrc.json` 为准：`printWidth` 120、`tabWidth` 2、`semi` true、`singleQuote` true、`trailingComma` all、`endOfLine` lf。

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

### 文件里还有三处每天会碰到的设置

`ignorePatterns` 是 `["/dist"]`，`proseWrap` 是 `"never"`，JSON5 有一份 `overrides`。

```json
{
  "ignorePatterns": ["/dist"],
  "proseWrap": "never"
}
```

### Markdown 段落不按行宽拆开

`proseWrap: "never"` 让博客和文档保持原来的段落，不折成很多短行。

```md
这一段会保持一整行，不会因为 printWidth 被拆开。
```

### 根上没有 prettier

devDependencies 里是 oxfmt，再装 Prettier 并在保存时也格式化，引号和分号会被写两遍。

```bash
pnpm format
```

### 检查不改这些键

各 app 的 `.oxlintrc.json` 里虽然写了 `eol-last`，当前 Oxlint 并不会因为少了末尾换行而失败；换行风格以这份 Oxfmt 的 `endOfLine` 为准。

```bash
pnpm lint
```

### CSS 继续走 Stylelint

`pnpm lint:style` 查 `.css` / `.scss`，Oxfmt 不代替这条命令。

```bash
pnpm lint:style
```

## 高级

### /dist 不参与格式化

`ignorePatterns` 里的 `"/dist"` 让构建输出留在原地。

```json
{ "ignorePatterns": ["/dist"] }
```

### 没指定忽略文件时还会读两份忽略

帮助写明：不传 `--ignore-path` 时，使用当前目录的 `.gitignore` 和 `.prettierignore`。

```bash
pnpm exec oxfmt --ignore-path .prettierignore
```

### JSON5 单独保住键上的引号

`overrides` 里 `*.json5` 使用 `quoteProps: "preserve"` 和 `singleQuote: true`。

```json
{
  "files": ["*.json5"],
  "options": { "quoteProps": "preserve", "singleQuote": true }
}
```

### --check 只看不写

有文件不符合配置时退出码不是 0，工作区不会被改，根 `package.json` 没有单独的 format 检查脚本。

```bash
oxfmt --check
```

### --list-different 只列路径

它列出将会被改写的文件，不写回，也不报告未使用变量。

```bash
oxfmt --list-different
```

### 从 Prettier 配置生成这份文件

`oxfmt --migrate prettier` 能迁到 `.oxfmtrc.json`，本仓库文件已经写好，根上没有 prettier 可迁。

```bash
oxfmt --migrate prettier
```

## 看完你应该能

- 说出 Oxfmt 管排版、Oxlint 管对错、Stylelint 管 CSS，保存时只有一个格式化器
- 跑 `pnpm format`，看到单引号、分号、多行尾逗号和 LF
- 对上 `^0.42.0`，并知道和 Prettier 3 只求 diff 小，不求每个字节相同
- 按 `.oxfmtrc.json` 改 `printWidth`、`tabWidth`、`semi`、`singleQuote`、`trailingComma`、`endOfLine`
- 用 `oxfmt --check` 让未格式化的文件失败，并且不在流水线里跑会写文件的 `pnpm format`
