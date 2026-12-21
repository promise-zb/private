# ESLint

**定位：** JS/TS 的代码质量。它抓 bug，以及风格里能分对错的部分，例如 React hooks。本仓库各应用的检查已经换成 **Oxlint**。学 ESLint，是为了读得懂规则名和插件，也知道哪些场景 Oxlint 还覆盖不了。

官方：[eslint.org](https://eslint.org/) · 现默认大版本 **9（平面配置，文件名 `eslint.config.js`）**

**怎么读**

| | 文档 |
| --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) |
| 2 | [规则、插件、平面配置](./02-concepts.md) |

检查管对错。格式化管排版。引号和分号只交给一个格式化器。保存时只跑这一个。

## 入门

### 它看的是会不会写错

ESLint 把源码解析成语法树，把没人读的变量、容易转错类型的比较、不该提交的 `debugger` 报出来。

```js
const name = 'Ada';
debugger;
```

### 引号和分号交给格式化

分号、引号、缩进、一行多长由 Prettier 或本仓库的 Oxfmt 统一改，ESLint 这边保持关闭。

```js
const user = { name: 'Ada' };
```

### 对一个目录跑一遍

`npx eslint src` 按当前配置检查 `src`，终端按文件打出规则名和行号。

```bash
npx eslint src
```

### 有 error 时命令失败

级别是 `error` 的规则被触发时，这条命令以退出码 1 结束。

```bash
npx eslint src
echo $?
```

### 只有警告时命令仍然成功

级别是 `warn` 时终端会打印提示，默认退出码仍是 0。

```js
console.log(user);
```

## 初级

### 先对主版本

`npx eslint --version` 打出的主版本号决定你该改哪一个配置文件。

```bash
npx eslint --version
```

### 9 默认读平面配置

从 9 起，被读取的文件是项目里的 `eslint.config.js`，它导出一个数组。

```js
export default [
  { rules: { eqeqeq: 'error' } },
];
```

### 8 读的是另一套文件名

8 读 `.eslintrc.*`，这一代在 2024-10 结束维护；9 要装兼容包才会去读它。

```js
module.exports = {
  rules: { 'no-console': 'warn' },
};
```

### 最常见的是没用到的变量

`no-unused-vars` 会指出 `name` 声明了之后没有任何读取。

```js
const name = 'Ada';
```

### 相等比较用三条等号

`eqeqeq` 要求把 `==` 写成 `===`，避免 `"1"` 被算进数字分支。

```js
if (count == 1) {
  start();
}
```

### 控制台输出通常只警告

`no-console` 常设成 `warn`：程序能跑，但这条日志会留在要提交的源码里。

```js
rules: { 'no-console': 'warn' }
```

## 中级

### 配置是一份数组

写在后面的配置对象覆盖前面的对象，子目录里不会再悄悄合并另一份 `.eslintrc`。

```js
export default [
  { rules: { eqeqeq: 'warn' } },
  { rules: { eqeqeq: 'error' } },
];
```

### files 把规则收在脚本上

`files` 让这一项里的 `rules` 只作用在匹配的路径上。

```js
{
  files: ['**/*.{js,jsx,ts,tsx}'],
  rules: { eqeqeq: 'error' },
}
```

### ignores 跳过构建目录

只含 `ignores` 的那一项是全局忽略，`dist` 不会进入检查。

```js
{ ignores: ['dist/**'] }
```

### 插件写成对象挂上去

平面配置里用 `plugins` 登记插件，再用 `规则前缀/规则名` 打开某一条。

```js
{
  plugins: { 'react-hooks': reactHooks },
  rules: { 'react-hooks/exhaustive-deps': 'error' },
}
```

### 格式规则用 prettier 配置关掉

`eslint-config-prettier` 放在数组最后，把 `quotes`、`semi`、`indent` 这类格式规则关掉。

```js
import prettier from 'eslint-config-prettier';

export default [js.configs.recommended, prettier];
```

### 本仓库日常检查不是 ESLint

根上没有 `eslint.config.js`，`pnpm lint` 是 `turbo run lint --filter=./apps/console/*`，各 app 跑的是 Oxlint。

```bash
pnpm lint
```

### --fix 只改规则允许的那一点

`npx eslint src --fix` 能把一部分 `==` 换成 `===`，不会按行宽把整份文件重排。

```bash
npx eslint src --fix
```

### 保存时只绑定一个格式化器

编辑器里的 format on save 只指向 Prettier 或只指向 Oxfmt，引号和分号只被改一次。

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode"
}
```

## 高级

### 警告条数也可以让命令失败

`--max-warnings 0` 表示还剩一条警告，退出码也不是 0。

```bash
npx eslint . --max-warnings 0
```

### 本仓库没有这条 ESLint 脚本

应用检查失败看的是 `pnpm lint`，根 `package.json` 里没有名为 eslint 的脚本，也没有把 `--max-warnings 0` 加进去。

```json
"lint": "turbo run lint --filter=./apps/console/*"
```

### 某一行可以单独关掉

`eslint-disable-next-line` 只放过紧挨着的下一行，其余行照常检查。

```js
// eslint-disable-next-line no-console
console.log(user);
```

### 自定义规则碰到节点就 report

内置的 `no-debugger` 已经会抓 `debugger`；自己的规则同样是在 `create` 里对某类节点调用 `context.report`。

```js
export default {
  meta: { type: 'problem' },
  create(context) {
    return {
      DebuggerStatement(node) {
        context.report({ node, message: '不要提交 debugger' });
      },
    };
  },
};
```

### 旧的 overrides 变成数组里的又一项

8 的 `overrides` 按 `files` 换一组规则；9 直接再放一个带 `files` 的对象，写在后面的生效。

```js
export default [
  { rules: { 'no-console': 'warn' } },
  { files: ['**/*.test.js'], rules: { 'no-console': 'off' } },
];
```

### 配置本身坏了是退出码 2

规则违规是退出码 1；配置文件语法错、插件没装上，是退出码 2。

```bash
npx eslint src
```

### 流水线只检查、不改文件

CI 跑 `npx eslint .`，本地才加 `--fix`；流水线机器上改过的内容不会自己变成一次提交。

```bash
npx eslint . --max-warnings 0
```

## 看完你应该能

- 说出检查管对错，引号和分号交给 Prettier 或 Oxfmt，保存时只有一个格式化器
- 跑 `npx eslint src`，凭退出码区分 error、warn 和配置错误
- 对照时间线，区分 `eslint.config.js` 和 `.eslintrc.*`
- 写一份数组配置，用 `files`、`ignores`、插件，并把 `eslint-config-prettier` 放在最后
- 用 `--fix` 修规则允许的代码，用 `--max-warnings 0` 让警告也失败
- 指出本仓库日常检查是 `pnpm lint`，根上没有 `eslint.config.js`
