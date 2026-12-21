# Oxlint

**定位：** Oxc 家族的检查器，用 Rust 实现最常用的 ESLint 规则，大约快 10 到 100 倍。本仓库根依赖 `oxlint ^1.57.0`。各 app 有自己的 `.oxlintrc.json`，内容相同。根脚本 `pnpm lint` 通过 turbo 跑这些 app。

官方：[oxc.rs/docs/guide/usage/linter](https://oxc.rs/docs/guide/usage/linter.html)

**怎么读**

| | 文档 |
| --- | --- |
| 1 | [版本与边界](./01-version-timeline.md) |
| 2 | [配置与本仓库](./02-usage.md) |

检查管对错。排版交给 Oxfmt。引号和分号只交给这一个格式化器。保存时只跑它。

## 入门

### 它看会不会写错

没用到的变量、留在源码里的 `console.log`、给 `const` 重新赋值，都归 Oxlint。

```js
const name = 'Ada';
console.log(user);
```

### 引号和分号不写在这份配置里

排版用根上的 `pnpm format`（oxfmt），保存时只绑定这一个格式化器。

```bash
pnpm format
```

### 在仓库根跑一遍

`pnpm oxlint` 使用根依赖里的 oxlint；出现 error 时退出码不是 0，只有 warning 时命令仍然成功。

```bash
pnpm oxlint
```

### 输出里的 eslint 前缀是规则命名空间

`eslint(no-unused-vars)` 表示这条规则沿用 ESLint 的名字，不表示仓库里还要再装一份 ESLint。

```text
eslint(no-unused-vars)
```

### 版本对上根依赖那一档

`pnpm exec oxlint --version` 落在 `^1.57.0` 即可，小版本会继续加规则。

```bash
pnpm exec oxlint --version
```

## 初级

### 未使用变量默认是警告

`const name = 'Ada'` 没有任何读取时，输出是警告，退出码是 0。

```js
const name = 'Ada';
```

### console.log 在本仓库是警告

各 app 把 `no-console` 设成 `warn`，留着这句时 `pnpm lint` 不会失败。

```js
console.log(user);
```

### 重新赋值 const 也是警告

`const` 再被赋值属于默认 correctness 里的一条，实测退出码同样是 0。

```js
const count = 1;
count = 2;
```

### 三条同时出现，命令仍然成功

未使用变量、`console.log`、重新赋值 `const` 都是警告时，退出码是 0。

```js
const name = 'Ada';
console.log(user);
const count = 1;
count = 2;
```

### 故意不用的参数用下划线开头

帮助文本会建议未使用的名字以 `_` 开头，改完这条警告消失。

```js
function onClick(_event) {
  close();
}
```

## 中级

### 各 app 的配置是同一份

`plugins` 是空数组，`categories` 是空对象，`ignorePatterns` 是空数组，`rules` 里点了四条。

```json
{
  "plugins": [],
  "categories": {},
  "rules": {
    "no-console": "warn",
    "no-empty-sequence": "error",
    "eol-last": "error",
    "eslint/no-unused-vars": "warn"
  },
  "ignorePatterns": []
}
```

### 写了 plugins 就换成数组里的名单

空数组覆盖默认插件集合，帮助里默认开着的 typescript、unicorn、oxc 不按那一套打开。

```json
"plugins": []
```

### 根上的全量检查走 turbo

`pnpm lint` 是 `turbo run lint --filter=./apps/console/*`，进到各 app 再跑该 app 的 `lint` 脚本。

```bash
pnpm lint
```

### 多数 app 的脚本带 --fix

`oxlint --fix` 只改规则允许自动改的代码；`apps/console/resume` 的脚本是不带 `--fix` 的 `oxlint`。

```json
"lint": "oxlint --fix"
```

### --fix 和 format 是两件事

前者改规则允许的那一点，后者按 `.oxfmtrc.json` 重排版。

```bash
pnpm format
```

### 把 eqeqeq 设成 error 之后，== 会失败

出现 `==` 时命令以退出码 1 结束；本仓库当前的 `rules` 里没有这条。

```json
{ "rules": { "eqeqeq": "error" } }
```

## 高级

### 当前这版不会按 eol-last 这个名字报错

配置里把它写成了 `error`，文件末尾没有换行时命令仍是 0，换行交给 Oxfmt 的 `endOfLine`。

```json
"eol-last": "error"
```

### foo, bar; 报的是另一条警告

这句触发的是 `no-unused-expressions` 警告，当前这版不会按 `no-empty-sequence` 报错。

```js
foo, bar;
```

### ignorePatterns 按配置文件的位置解释

现在是空数组，要跳过生成目录时再写 glob，路径相对这份 `.oxlintrc.json`。

```json
{ "ignorePatterns": ["**/gen/**", "dist/**"] }
```

### --max-warnings 0 让一条警告也失败

警告数量超过 0 时退出码变成非 0；本仓库的 `pnpm lint` 没有加这个参数。

```bash
pnpm oxlint --max-warnings 0
```

### jsPlugins 是实验能力

它可以试着加载 ESLint 插件，文档标成 alpha，不跟版本号承诺兼容；本仓库的配置没有这个字段。

```json
{ "jsPlugins": ["./custom-plugin.js"] }
```

### 提交前跑的是检查

`.husky/pre-commit` 执行 `pnpm -w lint-staged`，JS/TS 变更会触发 `pnpm lint`，不会去跑 `pnpm format`。

```js
'**/*.{js,jsx,ts,tsx,vue}': () => 'pnpm lint',
```

## 看完你应该能

- 说出 Oxlint 管对错、Oxfmt 管排版，保存时只跑一个格式化器
- 跑 `pnpm oxlint`，分清只有警告时退出码是 0，`eqeqeq` 设成 error 后 `==` 以 1 退出
- 读懂各 app 的 `.oxlintrc.json`，知道 `plugins: []` 会换掉默认插件
- 用 `pnpm lint` 检查各 app，并知道 resume 的脚本不带 `--fix`
- 按实测记住：`eol-last`、`no-empty-sequence` 这两个名字当前不会报错，`foo, bar;` 是 `no-unused-expressions` 警告
- 在需要时写 `ignorePatterns`，或加上 `--max-warnings 0`，并知道 `jsPlugins` 是实验的
