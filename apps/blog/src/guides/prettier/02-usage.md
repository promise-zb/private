# 2. 用法与分工

Prettier 把语法树再打印成代码。能改的选项很少。争论要不要分号没有技术结论，锁死一份配置，让全仓库同一副面孔即可。本仓库的格式化是 Oxfmt，键和 Prettier 相同。检查管对错，格式化管排版。引号和分号只交给一个格式化器，保存时只跑它。

## 入门

### 它管排版

空格、换行、引号、分号、尾逗号、一行大约多长，都在重印时决定。

```js
const user = { name: 'Ada', role: 'dev' };
```

### 它不管对错

变量有没有用到、`==` 还是 `===`、hooks 依赖、类型里的 `any`，格式化前后一样，交给 ESLint 或 Oxlint。

```js
const name = 'Ada';
if (count == 1) start();
```

### --write 是写回

`npx prettier --write .` 成功后，被改写的文件按同一套规则排好，逻辑不变。

```bash
npx prettier --write .
```

### 先看会改什么再决定要不要写

`npx prettier --list-different src` 只列出还没对齐的路径，不改文件。

```bash
npx prettier --list-different src
```

### 本仓库写回的命令是 pnpm format

根脚本就是 `oxfmt`，默认行为等同 `--write`，读的是根上的 `.oxfmtrc.json`。

```bash
pnpm format
```

## 初级

### printWidth 大约到多少列就换行

本仓库 Oxfmt 写的是 120；Prettier 自己的默认是 80，已经按 120 排过就维持 120。

```js
const label =
  user.firstName + ' ' + user.lastName + ' ' + user.title + ' ' + user.team;
```

### tabWidth 是缩进几个空格

本仓库是 2，一层缩进两个空格。

```js
function greet() {
  return 'hi';
}
```

### semi 决定句末有没有分号

本仓库 `semi: true`，语句结束会补上分号。

```js
const ready = true;
```

### singleQuote 把字符串收成单引号

本仓库 `singleQuote: true`，`"Ada"` 会变成 `'Ada'`。

```js
const user = { name: 'Ada' };
```

### trailingComma 管多行结构的最后一项

`"all"` 给多行对象、多行数组、多行函数参数的最后一项加逗号，这也是 Prettier 3 的默认，本仓库同样是 `all`。

```js
const user = {
  name: 'Ada',
  role: 'dev',
};
```

### trailingComma 还有 es5 和 none

`es5` 只在 ES5 合法的位置加尾逗号，函数参数不加；`none` 一律不加；本仓库用的是 `all`。

```json
{ "trailingComma": "all" }
```

### endOfLine 把换行收成 lf

本仓库是 `lf`，文件原来是 CRLF 时，一次格式化会让整份文件的换行符都进 diff。

```json
{ "endOfLine": "lf" }
```

### arrowParens 管箭头函数的括号

不写这个键时按 Prettier 默认 `always`，只有一个参数也加括号；写成 `avoid` 才会变成 `user => user.id`。

```js
const id = (user) => user.id;
```

### bracketSpacing 管花括号内侧的空格

不写时按 Prettier 默认 true，`{ name: 'Ada' }` 的括号和内容之间有空格；false 会收成 `{name: 'Ada'}`。

```js
const user = { name: 'Ada' };
```

### 本仓库那份核心值可以整段照抄

数字以 `.oxfmtrc.json` 为准：`printWidth` 120、`tabWidth` 2、`semi` true、`singleQuote` true、`trailingComma` all、`endOfLine` lf。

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

## 中级

### 配置放在项目根，只留一种文件名

`.prettierrc`、`.prettierrc.json`、`prettier.config.mjs`，或 `package.json` 的 `"prettier"` 字段，查找时稳定采用一份。

```json
{
  "printWidth": 120,
  "semi": true,
  "singleQuote": true
}
```

### package.json 里的字段长这样

键和独立文件相同；已经有 `.prettierrc.json` 时，不要再在这里写第二套。

```json
{
  "prettier": {
    "singleQuote": true,
    "semi": true
  }
}
```

### 用 --config 指到某一份文件

默认会向上查找；要固定读哪一份时加上 `--config`。

```bash
npx prettier --write src --config .prettierrc.json
```

### 和 ESLint 的分工用 eslint-config-prettier

把它放在 ESLint 数组最后，关掉 `indent`、`quotes`、`semi`，检查继续管未使用变量和 `==`。

```js
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';

export default [
  js.configs.recommended,
  {
    rules: {
      eqeqeq: 'error',
      'no-unused-vars': 'warn',
    },
  },
  prettier,
];
```

### 用一个文件把分工走通

先写成双引号、句末不写分号，再 `npx prettier --write` 这个文件：引号和分号会被改掉，变量名不动。

```bash
npx prettier --write src/main.js
```

### 格式化之后检查照样报未使用变量

接着跑 ESLint 或本仓库的 `pnpm lint`，`const name = 'Ada'` 这种没人读的声明该报还报。

```bash
pnpm lint
```

### 编辑器只指定一个 defaultFormatter

本仓库若已经把默认格式化器指到 Oxfmt，就不要再打开 `esbenp.prettier-vscode` 的 format on save。

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode"
}
```

### 根上没有 prettier 依赖

`pnpm format` 就是 oxfmt，`.oxfmtrc.json` 还有 `proseWrap: "never"` 和 `ignorePatterns`，再装 Prettier，保存时就会有两个格式化器抢同一份文件。

```bash
pnpm format
```

### proseWrap 管 Markdown 段落折不折行

Prettier 默认是 `preserve`，尽量保持原文的折行；本仓库 Oxfmt 写成 `never`，段落不按行宽拆开。

```json
{ "proseWrap": "never" }
```

### quoteProps 管对象键要不要加引号

Prettier 默认 `as-needed`，不必加引号的键会去掉引号；本仓库只在 JSON5 的覆盖里写了 `preserve`。

```js
const user = { name: 'Ada' };
```

### jsxSingleQuote 单独管 JSX 属性

不写时 JSX 属性仍是双引号，和 JS 字符串的 `singleQuote` 分开。

```jsx
const node = <Button label="Save" />;
```

### useTabs 决定用制表符还是空格

默认 false，配合 `tabWidth: 2` 就是两个空格；本仓库没有把 `useTabs` 设成 true。

```js
function greet() {
  return 'hi';
}
```

## 高级

### .prettierignore 一行一个路径

构建目录和锁文件放进去，`#` 开头是注释；这个文件和 ESLint 的 `ignores` 各管各的。

```text
# 构建产物
dist
pnpm-lock.yaml
```

### 忽略的是重排，检查仍可扫 src

格式化跳过 `dist` 时，ESLint 或 Oxlint 仍然按自己的忽略列表扫源码。

```bash
npx prettier --check src
```

### --check 失败只说明排版没对齐

退出码不是 0，并且不写文件；未使用变量要看检查命令的退出码。

```bash
npx prettier --check src
```

### 本地写、流水线查

本机用 `--write`，CI 用 `--check`，本仓库没有 prettier 脚本，检查排版时调用 `oxfmt --check`。

```bash
oxfmt --check
```

### --write 放进流水线会改工作区

流水线机器上改完的内容不会自己变成一次提交，所以 CI 只跑 `--check`。

```bash
npx prettier --check .
```

### prettier-ignore 保住一小段手写排版

注释写在要保住的节点前面，矩阵这类对齐不会被收成一行。

```js
// prettier-ignore
const matrix = [
  1, 0, 0,
  0, 1, 0,
  0, 0, 1,
];
```

### 范围格式化只动一段

`--range-start` 和 `--range-end` 用字符偏移只重排这一段，适合编辑器对选区格式化。

```bash
npx prettier --write src/main.js --range-start 0 --range-end 80
```

### requirePragma 只格式化标了记号的文件

文件顶部有 `@format` 时才重排，用来在大仓库里逐个文件打开格式化。

```js
/** @format */
const user = { name: 'Ada' };
```

### 插件跟 3 的接口绑定

`plugins` 数组里放兼容 3 的包；2 的插件不能直接写进来。

```json
{
  "plugins": ["prettier-plugin-example"]
}
```

### 从 Prettier 迁到本仓库的 Oxfmt

把 `.prettierrc` 的键抄进 `.oxfmtrc.json`，跑 `pnpm format`，看 diff 是不是只剩注释折行之类的边角，然后去掉 Prettier 依赖。

```bash
pnpm format
```

### 改完忽略列表再确认 src 还在范围内

`npx prettier --list-different src` 仍能看见业务文件，才说明 `.prettierignore` 没有把源码划出去。

```bash
npx prettier --list-different src
```

### bracketSameLine 管标签的右括号放哪

默认 false，多行 JSX 的 `>` 单独成行；本仓库没有改这个键。

```jsx
<button
  type="button"
>
  Save
</button>
```

## 看完你应该能

- 跑 `npx prettier --write .`，看到引号、分号、尾逗号和大约 120 列的换行
- 说清 `printWidth`、`tabWidth`、`semi`、`singleQuote`、`trailingComma`、`endOfLine`、`arrowParens`、`bracketSpacing` 各改哪一处
- 用 `eslint-config-prettier` 关掉 ESLint 的格式规则，保存时只留一个格式化器
- 写 `.prettierignore`，把 `dist` 和 `pnpm-lock.yaml` 排除
- 分清 `--write` 改文件、`--check` 和 `--list-different` 只报告
- 知道本仓库实际命令是 `pnpm format` 和 `oxfmt --check`，核心数字以 `.oxfmtrc.json` 为准
