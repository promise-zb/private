# 2. 规则、插件、平面配置

ESLint 在运行前读语法树，把会出问题的写法报出来。分号、引号、换行、一行多长，交给 Prettier 或本仓库的 Oxfmt。两边的分工用 `eslint-config-prettier`：它关掉 ESLint 里的格式规则，避免同一处被改两次。保存时只跑一个格式化器。

## 入门

### 它管对错

变量写了没人读、`==` 做了意料之外的类型转换、React hooks 漏了依赖、源码里留着 `debugger`，都归检查。

```js
if (count == 1) {
  start();
}
```

### 排版交给格式化工具

单引号还是双引号、句末有没有分号、对象最后一项的逗号、`printWidth`，由格式化工具统一改。

```js
const user = { name: 'Ada', role: 'dev' };
```

### 最小命令扫一个目录

`npx eslint src` 按配置检查 `src`，终端按文件列出规则名和行号。

```bash
npx eslint src
```

### error 让进程以 1 退出

有 `error` 时命令失败，脚本和流水线可以把这个退出码当成「检查没过」。

```bash
npx eslint src
```

### 只有 warn 时退出码是 0

`warn` 会打印出来，默认不失败；想让警告也失败，要另外加 `--max-warnings`。

```js
console.log(user);
```

### 配置文件坏了是退出码 2

规则问题是 1，配置解析失败或插件找不到是 2，先修配置再看业务代码。

```bash
npx eslint src
```

### 每条规则三档

`off` 不查，`warn` 只提示，`error` 让命令以 1 退出。

```js
rules: {
  'no-console': 'warn',
  eqeqeq: 'error',
}
```

### 带选项时第一项是级别

方括号第一项是 `off` / `warn` / `error`，第二项是这条规则自己的选项。

```js
rules: {
  'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
}
```

## 初级

### no-unused-vars 抓声明了没人读的名字

`name` 声明之后没有任何读取，这条规则就会报。

```js
const name = 'Ada';
```

### 下划线开头的参数可以放过

`argsIgnorePattern: '^_'` 表示参数名以下划线开头就放过，用来接住接口里必须有、函数里确实不用的参数。

```js
function onClick(_event) {
  close();
}
```

### 下划线开头的局部变量同样可以放过

`varsIgnorePattern: '^_'` 作用于局部变量，故意留着的 `_draft` 不会再报未使用。

```js
rules: {
  'no-unused-vars': ['warn', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }],
}
```

### eqeqeq 要求 ===

`==` 会把字符串 `"1"` 也放进这个分支，比较写成 `===`。

```js
if (count == 1) {
  start();
}
```

### no-console 常设成警告

这条日志能跑，但会留在要提交的源码里，所以级别多用 `warn`。

```js
console.log(user);
```

### no-debugger 抓调试语句

`debugger` 留在源码里会在打开开发者工具时把页面停住。

```js
function save() {
  debugger;
}
```

### exhaustive-deps 看 effect 的依赖

effect 读了 `name`，依赖数组却是空的，`name` 更新后标题不会变。

```js
useEffect(() => {
  document.title = name;
}, []);
```

### --fix 只改标明能安全改的地方

`npx eslint src --fix` 可以把一部分 `==` 换成 `===`，改完再跑一次，同一条消失就说明这一处过了。

```bash
npx eslint src --fix
```

### 下一行可以单独放过

`eslint-disable-next-line` 后面写规则名，只影响紧接着的那一行。

```js
// eslint-disable-next-line no-console
console.log(user);
```

### 整个文件可以在顶部关掉一条

文件第一行的 `eslint-disable` 对全文件生效，范围比单行大，用的时候写上具体规则名。

```js
/* eslint-disable no-console */
console.log(user);
```

### 本仓库的同名规则写在 Oxlint 里

各 app 的 `.oxlintrc.json` 把 `eslint/no-unused-vars` 设成 `warn`，`no-console` 也是 `warn`，名字和这里相通。

```json
{
  "rules": {
    "no-console": "warn",
    "eslint/no-unused-vars": "warn"
  }
}
```

## 中级

### 9 默认读 eslint.config.js

项目根这份文件导出一个数组，这就是平面配置；本仓库根 `package.json` 是 `"type": "module"`，所以用 ESM 的 `export default`。

```js
export default [];
```

### 后面的项覆盖前面的项

同一条规则出现两次时，数组里更靠后的级别生效。

```js
export default [
  { rules: { eqeqeq: 'warn' } },
  { rules: { eqeqeq: 'error' } },
];
```

### 官方推荐集来自 @eslint/js

`js.configs.recommended` 是 9 的那组基础规则，放在数组靠前的位置。

```js
import js from '@eslint/js';

export default [js.configs.recommended];
```

### files 限制这一项作用在哪些路径

没有 `files` 的规则项会尽量作用到所有被检查的文件，写上 glob 就收窄。

```js
{
  files: ['**/*.{js,jsx,ts,tsx}'],
  rules: {
    eqeqeq: 'error',
    'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
  },
}
```

### 只有 ignores 的对象是全局忽略

这一项别的键都没有，`dist/**` 整段跳过，相当于以前的忽略文件。

```js
{ ignores: ['dist/**', '**/gen/**'] }
```

### 和 rules 写在一起的 ignores 只影响该项

同一个对象里既有 `rules` 又有 `ignores` 时，这些忽略只让这一项的规则不作用于那些路径。

```js
{
  files: ['**/*.js'],
  ignores: ['**/*.test.js'],
  rules: { 'no-console': 'error' },
}
```

### 插件先登记再打开规则

`plugins` 的键是规则名前缀，`react-hooks/exhaustive-deps` 里的 `react-hooks` 就是这个键。

```js
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  {
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/exhaustive-deps': 'error' },
  },
];
```

### 语言选项写在 languageOptions

`ecmaVersion`、`sourceType` 和全局变量放在这里；8 的 `env` 在 9 里改成显式的 `globals`。

```js
import globals from 'globals';

export default [
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: globals.browser,
    },
  },
];
```

### TypeScript 用 v8 的推荐配置展开

`typescript-eslint` v8 自带解析器，把 `tseslint.configs.recommended` 展开进数组，和 ESLint 9 对齐。

```js
import tseslint from 'typescript-eslint';

export default [...tseslint.configs.recommended];
```

### eslint-config-prettier 必须靠后

它关掉 `indent`、`quotes`、`semi` 以及和 Prettier 冲突的格式规则；放在推荐集前面会被后面的配置重新打开。

```js
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';

export default [js.configs.recommended, prettier];
```

### 旧的 eslintrc 只作对照

8 的 `extends`、`parser`、`overrides`、`env`，在 9 里分别变成数组里的推荐配置、`languageOptions.parser`、再加一个带 `files` 的对象、以及 `languageOptions.globals`。

```js
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  extends: ['eslint:recommended'],
  env: { browser: true },
  overrides: [{ files: ['**/*.test.js'], rules: { 'no-console': 'off' } }],
};
```

### overrides 的思路是再推一个带 files 的对象

测试文件把 `no-console` 关掉，就在数组后面加一项，用 `files` 圈住 `**/*.test.js`。

```js
export default [
  { rules: { 'no-console': 'warn' } },
  { files: ['**/*.test.js'], rules: { 'no-console': 'off' } },
];
```

### 一份日常会用到的数组长这样

推荐集、全局忽略、脚本上的规则、最后的 prettier，按这个顺序放，引号和分号不会再被 ESLint 改。

```js
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';

export default [
  js.configs.recommended,
  { ignores: ['dist/**'] },
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    rules: {
      eqeqeq: 'error',
      'no-console': 'warn',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  prettier,
];
```

### 本仓库根上没有这份文件

`pnpm lint` 是 `turbo run lint --filter=./apps/console/*`，各 app 的 `lint` 调用 Oxlint；同一批 `no-unused-vars` 在 `.oxlintrc.json` 里看名字。

```bash
pnpm lint
```

### 保存时只跑一个格式化器

Prettier 和 Oxfmt 都在保存时写文件的话，引号和分号会被来回改；编辑器只留一个 defaultFormatter。

```json
{
  "editor.formatOnSave": true
}
```

## 高级

### 自定义规则的形状是 meta 加 create

`meta.type` 用 `problem` 表示这是对错问题，`create` 返回的对象按语法树节点名挂回调。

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

### 自己的规则挂到插件键下面

`plugins.local.rules` 里的键拼上前缀，变成 `local/no-debugger`，再在 `rules` 里设成 `error`。

```js
const noDebugger = {
  meta: { type: 'problem' },
  create(context) {
    return {
      DebuggerStatement(node) {
        context.report({ node, message: '不要提交 debugger' });
      },
    };
  },
};

export default [
  {
    plugins: { local: { rules: { 'no-debugger': noDebugger } } },
    rules: { 'local/no-debugger': 'error' },
  },
];
```

### 生成代码放进全局忽略

OpenAPI 的 `gen/` 和构建目录一起写进只含 `ignores` 的那一项，手写源码继续检查。

```js
export default [{ ignores: ['dist/**', '**/gen/**'] }];
```

### --max-warnings 0 连一条警告也不放过

还有 warn 时退出码不是 0，流水线用它把「只是警告」也变成失败。

```bash
npx eslint . --max-warnings 0
```

### 本仓库的 pnpm lint 没加这个参数

根脚本只是 `turbo run lint --filter=./apps/console/*`，没有 eslint，也没有 `--max-warnings 0`。

```json
"lint": "turbo run lint --filter=./apps/console/*"
```

### 没用到的关闭注释也可以报

`reportUnusedDisableDirectives` 设成 `error` 时，已经不会触发的 `eslint-disable` 注释自己变成一条错误。

```js
{
  linterOptions: {
    reportUnusedDisableDirectives: 'error',
  },
}
```

### 按类型信息检查会多跑一遍 TypeScript

typed lint 需要 `parserOptions.project` 指向 `tsconfig`，报得更准，也更慢；本仓库日常检查用 Oxlint，没有这份 ESLint 工程。

```js
languageOptions: {
  parserOptions: {
    project: './tsconfig.json',
  },
}
```

### 常见插件各自补一块

`eslint-plugin-react` 管 JSX 实践，`eslint-plugin-react-hooks` 管 hooks，`eslint-plugin-import` 管 import 顺序和循环，`eslint-plugin-jsx-a11y` 管无障碍，`eslint-plugin-vue` 管 Vue 单文件。

```js
rules: {
  'react-hooks/exhaustive-deps': 'error',
  'import/no-cycle': 'error',
}
```

## 看完你应该能

- 跑 `npx eslint src`，分清 error 退出码 1、只有 warn 时是 0、配置坏了是 2
- 改掉未使用变量，或给 `_` 开头的参数和变量加上忽略正则
- 写出一份数组配置：`files`、全局 `ignores`、插件、末尾的 `eslint-config-prettier`
- 把 8 的 `extends` / `overrides` 对上 9 里的推荐配置和带 `files` 的对象
- 用 `--fix` 修规则允许的代码，用 `--max-warnings 0` 让警告也失败
- 写出一条会 `report` 的自定义规则，并挂进 `plugins`
- 说明本仓库日常是 `pnpm lint`（Oxlint），引号和分号不交给 ESLint，保存时只有一个格式化器
