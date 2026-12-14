# Prettier

**定位：** 意见很固定的格式化工具。它把代码解析成语法树，再按同一套规则打印回来。它几乎不讨论「这种空格算不算错」，只让整个仓库长得一样。本仓库的格式化已经换成 **Oxfmt**，选项刻意和 Prettier 对齐。

官方：[prettier.io](https://prettier.io/)

**怎么读**

| | 文档 |
| --- | --- |
| 1 | [版本](./01-version-timeline.md) |
| 2 | [用法与和 ESLint 分工](./02-usage.md) |

格式化管排版。检查管对错。引号和分号只交给这一个格式化器。保存时只跑它。

## 入门

### 它重印排版，不改逻辑

Prettier 按配置把空格、换行、引号、分号、尾逗号打成同一副样子，变量名和分支保持原样。

```js
const user = { name: 'Ada', role: 'dev' };
```

### 对错仍交给检查

没用到的变量、`==` 还是 `===`、hooks 依赖，Prettier 跑完还在，要靠 ESLint 或本仓库的 Oxlint。

```js
const name = 'Ada';
```

### --write 把文件写回去

`npx prettier --write .` 按配置重写当前目录里会处理的文件，成功后这些文件是同一套排版。

```bash
npx prettier --write .
```

### 也可以只写一个文件

路径写到具体文件时，只重排这一份，方便对着 diff 看引号和分号。

```bash
npx prettier --write src/main.js
```

### 保存时只绑定这一个

编辑器的 format on save 只指向 Prettier 扩展，或只指向本仓库的 Oxfmt，不要两个都在保存时写文件。

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode"
}
```

## 初级

### 先分清 3 还是 2

`npx prettier --version` 的主版本是 3 时，按 2023-07 之后的默认来：纯 ESM，`trailingComma` 默认 `all`。

```bash
npx prettier --version
```

### 多行结构的最后一项带着逗号

3 的默认 `trailingComma: "all"` 会在多行对象、多行数组、多行参数的最后一项后面加逗号。

```js
const user = {
  name: 'Ada',
  role: 'dev',
};
```

### 单引号和分号是排版

`singleQuote: true` 把双引号收成单引号，`semi: true` 在句末补上分号。

```js
const user = { name: 'Ada' };
```

### 2 的插件不能直接用在 3 上

3 的插件接口和 2 不兼容，升级后要换成标明兼容 3 的插件版本。

```bash
npx prettier --version
```

### 本仓库的格式化命令是 oxfmt

根脚本 `pnpm format` 调用 oxfmt，键名和 Prettier 相同，根 devDependencies 里没有 prettier。

```bash
pnpm format
```

## 中级

### 少数几个键锁死整仓的脸

本仓库 Oxfmt 把 `printWidth` 锁成 120，`tabWidth` 2，`semi` true，`singleQuote` true，`trailingComma` all，`endOfLine` lf。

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

### 行宽 120 比 Prettier 默认的 80 宽

已经按 120 排过的仓库，再改回 80 会让大量换行进 diff，逻辑不变。

```js
const label = user.firstName + ' ' + user.lastName;
```

### ESLint 的格式规则关掉

`eslint-config-prettier` 放在 ESLint 配置数组的最后，`quotes`、`semi`、`indent` 不再由检查去改。

```js
import prettier from 'eslint-config-prettier';

export default [js.configs.recommended, prettier];
```

### 一个项目只留一种配置文件

`.prettierrc.json` 和 `package.json` 里的 `"prettier"` 字段各写一套时，查找顺序只会稳定采用其中一份。

```json
{
  "singleQuote": true,
  "semi": true
}
```

### 配置文件可以是 JSON

`.prettierrc`、`.prettierrc.json` 写这份 JSON；`"type": "module"` 的包也可以用 `prettier.config.js`。

```json
{
  "printWidth": 120,
  "singleQuote": true
}
```

### 换行符锁成 lf

Windows 上常见的 CRLF 在 `endOfLine: "lf"` 下会整文件变成 LF，之后 diff 里只剩真正的改动。

```json
{ "endOfLine": "lf" }
```

## 高级

### 不参与重排的路径写在 .prettierignore

一行一个路径，`#` 开头是注释，`dist` 和锁文件放进去。

```text
dist
pnpm-lock.yaml
```

### --check 只看不写

有文件还没格式化时，`npx prettier --check src` 的退出码不是 0，文件保持原样。

```bash
npx prettier --check src
```

### --list-different 只列路径

这条列出排版还没对齐的文件，不报告未使用变量。

```bash
npx prettier --list-different src
```

### 忽略写宽了，检查会变绿

该查的 `src` 被写进 `.prettierignore` 之后，`--check` 不再看见它；业务源码要从忽略列表里拿掉。

```bash
npx prettier --list-different src
```

### 本机写回，流水线只检查

本地用 `--write` 或保存时的那一个格式化器，CI 用 `--check`；本仓库没有 prettier 脚本，对应命令是 `oxfmt --check`。

```bash
oxfmt --check
```

### 某一小段可以不重排

`prettier-ignore` 让紧接着的那一段保持手写排版，其余文件仍按配置重排。

```js
// prettier-ignore
const matrix = [
  1, 0, 0,
  0, 1, 0,
];
```

### 单个参数的箭头函数默认也加括号

`arrowParens` 不写时是 `always`，一个参数也写成 `(user) => user.id`。

```js
const id = (user) => user.id;
```

## 看完你应该能

- 用一句话分清 Prettier 管排版、ESLint 或 Oxlint 管对错
- 跑 `npx prettier --write .`，看见图引号、分号和多行尾逗号被统一
- 对照 3.0（2023-07）记住默认尾逗号是 `all`，并且 3 是纯 ESM
- 把 `printWidth`、`tabWidth`、`semi`、`singleQuote`、`trailingComma`、`endOfLine` 锁成和本仓库 Oxfmt 一样
- 用 `eslint-config-prettier` 关掉检查里的格式规则，保存时只留一个格式化器
- 写 `.prettierignore`，用 `--check` 让未格式化的文件在 CI 里失败
