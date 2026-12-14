# 1. Prettier 版本时间线

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 1.x | 2017 | 爆红；少配置 |
| **2.0** | 2020 | `--end-of-line`、更好的 TS |
| **3.0** | 2023-07 | **纯 ESM**、默认 `trailingComma: "all"`、插件 API 不兼容 2 |

格式化管排版，检查管对错。本仓库根脚本 `pnpm format` 是 oxfmt，选项按 Prettier 3 这一套锁。保存时只跑这一个格式化器。

## 入门

### 日常对的是 3.0 这一行

2023-07 的 3.0 把默认尾逗号改成 `all`（函数参数也算），插件接口和 2 不兼容，包本身是纯 ESM。

```js
function greet(
  name,
  role,
) {}
```

### 先看主版本号

`npx prettier --version` 打出 3，就按 ESM 和 `trailingComma: "all"` 来；打出 2，就还在上一代默认上。

```bash
npx prettier --version
```

### 1.x 靠少配置流行

2017 的 1.x 把「几乎不讨论空格对错、直接重印」做成默认，后来的选项表一直很短。

```bash
npx prettier --write src
```

### 2.0 补上换行符开关

2020 的 2.0 加上 `--end-of-line`，TypeScript 的打印也更好，仓库可以把换行锁成 `lf`。

```bash
npx prettier --write src --end-of-line lf
```

### 本仓库不走 prettier 这条命令

根 `package.json` 的 `format` 是 `oxfmt`，devDependencies 里的格式化包是 `oxfmt ^0.42.0`。

```bash
pnpm format
```

## 初级

### 3 的默认尾逗号写在最后一项后面

多行对象的 `role` 后面有逗号，这是 `trailingComma: "all"`，3.0 起这就是默认。

```js
const user = {
  name: 'Ada',
  role: 'dev',
};
```

### 多行参数同样带尾逗号

`all` 包含函数参数；2 里常见的默认 `es5` 不会给这种参数列表加最后一项逗号。

```js
function greet(
  name,
  role,
) {
  return name;
}
```

### 2 升到 3 时先换插件

旧插件按 2 的接口写，跑在 3 上会报插件不兼容；先对 `--version`，再换标明兼容 3 的插件。

```bash
npx prettier --version
```

### 单引号和分号跟版本无关，跟配置有关

`singleQuote` 和 `semi` 在 2 和 3 里都有，本仓库 Oxfmt 把它们锁成 true。

```js
const user = { name: 'Ada' };
```

### 第一次格式化可能整文件换引号

双引号换成单引号时 diff 会铺满，行为没变，看 diff 时先确认是不是只有引号和空白。

```js
const user = { name: 'Ada' };
```

## 中级

### 3 是纯 ESM

在 CommonJS 文件里 `require('prettier')` 要另想办法；配置可以写成 `prettier.config.cjs`。

```js
// prettier.config.cjs
module.exports = {
  singleQuote: true,
};
```

### package.json 标了 type module 时可以用 .js

`"type": "module"` 的包里，`prettier.config.js` 用 `export default` 写配置。

```js
export default {
  semi: true,
  singleQuote: true,
};
```

### JSON 配置仍然能用

`.prettierrc`、`.prettierrc.json` 不涉及 ESM，一个项目只留一种文件名。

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

### 这些值就是本仓库 Oxfmt 的核心选项

`.oxfmtrc.json` 里 `printWidth` 是 120，`tabWidth` 是 2，`semi` 是 true，`singleQuote` 是 true，`trailingComma` 是 `all`，`endOfLine` 是 `lf`。

```bash
pnpm format
```

### 和 ESLint 一起用时格式只留 Prettier

`eslint-config-prettier` 关掉检查里的引号、分号、缩进，保存时只绑定一个格式化器。

```js
import prettier from 'eslint-config-prettier';

export default [js.configs.recommended, prettier];
```

### 本仓库不要再装一个 Prettier 来保存

根上已经用 oxfmt 写文件，再打开 Prettier 的 format on save，同一行会被写两遍。

```json
{
  "editor.formatOnSave": true
}
```

### 2 和 3 不要在同一个保存动作里各跑一次

主版本只留一个，配置文件也只留一份，重排结果才稳定。

```bash
npx prettier --version
```

## 高级

### 换行、插件、ESM 对齐之后再跑检查

`--check` 用的是当前这份配置；版本和插件还对不齐时，失败原因会混在排版里。

```bash
npx prettier --check src
```

### 有文件不符合配置时退出码不是 0

CI 用 `--check` 让未格式化的文件失败，命令本身不把文件写回去。

```bash
npx prettier --check src
```

### 本仓库检查格式用的是 oxfmt

根 `package.json` 没有 prettier 脚本，未格式化要失败时直接调用 `oxfmt --check`。

```bash
oxfmt --check
```

### --write 和 --check 方向相反

`--write` 改文件，适合本机和保存；`--check` 只报告，适合流水线。

```bash
npx prettier --write src
```

### 忽略文件跟版本独立

`.prettierignore` 在 2 和 3 里都是一行一个路径，`dist` 不参与重排。

```text
dist
pnpm-lock.yaml
```

### 3 的插件要按 3 的 API 写

业务仓库多数只用内置的 JS、TS、JSON、Markdown；自定义模板语言的插件必须标明兼容 3。

```js
export const languages = [{ name: 'example', parsers: ['example'] }];
```

### 迁到 Oxfmt 时把键抄过去

把 `.prettierrc` 里的键写进 `.oxfmtrc.json`，跑一次 `pnpm format`，再去掉 Prettier 依赖；本仓库这一步已经做完。

```bash
pnpm format
```

## 看完你应该能

- 用 `npx prettier --version` 分清 2 和 3
- 认出多行结构末尾的逗号来自 3.0（2023-07）的默认 `all`
- 说出 2.0（2020）补上了 `--end-of-line`，3 是纯 ESM
- 选一种配置文件：`.prettierrc.json`、`prettier.config.cjs` 或 `package.json` 的 `"prettier"`
- 把核心选项配成和本仓库 Oxfmt 相同，保存时只留一个格式化器
- 用 `--check` 让未格式化的文件失败，并知道本仓库实际跑的是 `pnpm format` 和 `oxfmt --check`
