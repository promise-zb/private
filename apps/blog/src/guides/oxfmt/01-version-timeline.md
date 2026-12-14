# 1. Oxfmt 版本

Oxfmt 随 Oxc 工具链发版。0.x、0.4x 仍可能改默认值。本仓库锁 `oxfmt ^0.42.0`。

它的目标：在 Prettier 3 的结果上尽量让 diff 小，从 Prettier 迁过来时主要改命令行。不能保证 100% 字节级一致。注释怎么折行、一些边角语法，仍可能不同。

语言覆盖：JS、TS、JSON、Markdown 等，以当前版本为准。Svelte 等是后加的。CSS 本仓库仍用 Stylelint，不是 Oxfmt 一家包办。格式化管排版，检查管对错。保存时只跑这一个格式化器。

## 入门

### 先对版本号

`pnpm exec oxfmt --version` 落在根依赖 `oxfmt ^0.42.0` 这一档，0.x 还可能改默认值，所以版本写进依赖，不跟着最新版漂。

```bash
pnpm exec oxfmt --version
```

### 它只重印，不判对错

变量有没有用、hooks 依赖对不对，看 Oxlint 的 `pnpm lint`。

```bash
pnpm lint
```

### CSS 和 SCSS 走另一条命令

`pnpm lint:style` 是 Stylelint，Oxfmt 不把样式规则也检查了。

```bash
pnpm lint:style
```

### 和 Prettier 3 对齐的是选项名

`semi`、`singleQuote`、`trailingComma`、`printWidth`、`tabWidth`、`endOfLine` 用的就是 Prettier 那套键。

```json
{ "singleQuote": true, "semi": true }
```

### 本仓库格式化不走 prettier

根 `package.json` 的 `format` 是 `oxfmt`，devDependencies 里没有 prettier。

```bash
pnpm format
```

## 初级

### 单引号、分号、空格是每天能看见的改动

`singleQuote`、`semi` 和默认的运算符两侧空格，会把双引号、缺分号的句子收成仓库的样子。

```js
const user = { name: 'Ada', role: 'dev' };
```

### 多行尾逗号对应 trailingComma all

这和 Prettier 3 的默认相同，本仓库文件里写的就是 `"all"`。

```js
const user = {
  name: 'Ada',
  role: 'dev',
};
```

### 行宽是文件里的 120

Prettier 常见默认是 80，本仓库 `printWidth` 是 120，缩进 `tabWidth` 是 2。

```json
{ "printWidth": 120, "tabWidth": 2 }
```

### 换行是 lf

`endOfLine: "lf"` 把 CRLF 收成 LF，第一次格式化时整文件的换行符都会进 diff。

```json
{ "endOfLine": "lf" }
```

### 第一次大 diff 多半是引号

双引号整文件换成单引号时，代码行为没变，看 diff 时先确认是不是只有引号和空白。

```js
const user = { name: 'Ada' };
```

## 中级

### 配置只在仓库根

`.oxfmtrc.json` 不在各个 app 里再复制一份，`pnpm format` 在根上按这一份跑。

```bash
pnpm format
```

### 核心值和 Prettier 3 那一套对齐

`printWidth` 120、`tabWidth` 2、`semi` true、`singleQuote` true、`trailingComma` `"all"`、`endOfLine` `"lf"`，数字以文件为准。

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

### proseWrap 在文件里是 never

Markdown 段落不按 120 列折开，Prettier 默认的 `preserve` 和这里不同，以本仓库这份为准。

```json
{ "proseWrap": "never" }
```

### 什么时候用它

改 JS、TS、JSON、Markdown 的排版，包括保存和 `pnpm format`，都读这一份配置。

```bash
pnpm exec oxfmt --write src
```

### 不要和 Prettier 同时保存

两个格式化器都在保存时写文件，会把同一行的引号和分号改两次，编辑器只留 Oxfmt。

```json
{ "editor.formatOnSave": true }
```

### Vite+ 可以把 Oxc 工具收成一条命令

`vp check` 是那条合并入口，本仓库是分开的：`pnpm format` 与 `pnpm lint`。

```bash
pnpm format
```

### 迁完之后根上就没有 prettier

把 `.prettierrc` 的键抄进 `.oxfmtrc.json` 并跑过 `pnpm format` 之后，格式化只留 oxfmt，本仓库已经是这个状态。

```bash
pnpm format
```

## 高级

### 锁版本是为了默认值不无声变化

0.4x 若改了默认值，写着 `^0.42.0` 的仓库要等你升级依赖才会变，升级小版本后跑一次 `pnpm format`，看 git diff 是不是只剩边角。

```bash
pnpm exec oxfmt --version
```

### 对不齐 Prettier 的边角以本仓库结果为准

注释折行、少见语法和 Prettier 字节不同时，继续用 `.oxfmtrc.json` 打出来的样子。

```bash
pnpm format
```

### --migrate prettier 从 Prettier 配置生成文件

帮助里的来源还有 biome，本仓库已经手写好 `.oxfmtrc.json`，没有 prettier 可迁。

```bash
oxfmt --migrate prettier
```

### --check 不写文件

未格式化则退出码非 0，版本先锁住，这条检查的结果才稳定。

```bash
oxfmt --check
```

### --list-different 适合在写回之前看名单

它只列出将会变化的路径，本地确认后再 `pnpm format`。

```bash
oxfmt --list-different
```

### --init 会写出一份默认配置

本仓库根上已经有 `.oxfmtrc.json`，再跑 `--init` 会和现有文件撞在一起，日常改的是现有这一份。

```bash
pnpm exec oxfmt --help
```

### 忽略构建目录写在配置里

`ignorePatterns` 含 `"/dist"`，不传 `--ignore-path` 时，还会读 `.gitignore` 和 `.prettierignore`。

```json
{ "ignorePatterns": ["/dist"] }
```

## 看完你应该能

- 用 `pnpm exec oxfmt --version` 对上 `^0.42.0`
- 认出单引号、分号、多行尾逗号是 Prettier 3 那一套键
- 说明本仓库 `pnpm format` 就是 oxfmt，根上没有 prettier
- 把 CSS 留给 `pnpm lint:style`，保存时不再开第二个格式化器
- 用 `oxfmt --check` 看未格式化的文件，用 `pnpm format` 在本机写回
- 知道和 Prettier 只求 diff 小，注释折行这类边角以 `.oxfmtrc.json` 的结果为准
