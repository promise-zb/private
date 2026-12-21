# 1. ESLint 版本时间线

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 1–3 | 2013–2016 | 取代 JSHint；可插拔规则 |
| 4–6 | 2017–2019 | 范围收紧、`eslint:recommended` 进化 |
| **7** | 2020 | 可选链等语法、报告格式 |
| **8** | 2021 | `eslintrc` 成熟期；**2024-10 EOL** |
| **9.0** | 2024-04 | **默认 Flat Config**（`eslint.config.js`）；eslintrc 要兼容包才读 |

| 包 | 对齐 |
| --- | --- |
| `eslint` 8 | `.eslintrc.*`；`eslint-plugin-react` 老文档 |
| `eslint` 9 | `eslint.config.js`；**typescript-eslint v8** |
| `eslint-plugin-react-hooks` | 跟 React 版本；19.2 要新到认识 `useEffectEvent` |
| `@eslint/js` | 9 的官方推荐集 |
| `eslint-config-prettier` | 关掉和 Prettier 冲突的格式规则 |

Oxlint 的规则 id 大量沿用 ESLint 社区的名字（`no-unused-vars`）。先把上面两张表对上，再读 Oxlint 文档会快很多。检查管对错，格式化管排版。

## 入门

### 表的最后一行是现在的默认

从 2024-04 的 9.0 起，ESLint 默认读 `eslint.config.js`，更早的 `.eslintrc.*` 要装兼容包才会被 9 读取。

```js
export default [];
```

### 先看本机打出来的主版本

`npx eslint --version` 的主版本号去对表：9 按平面配置写，8 继续用 `.eslintrc.*`。

```bash
npx eslint --version
```

### 1 到 3 把规则做成可插拔

2013–2016 的 1–3 用可插拔规则取代 JSHint，后来的规则名就是从这里长出来的。

```js
rules: { eqeqeq: 'error' }
```

### 4 到 6 把推荐集收紧

2017–2019 的 4–6 让 `eslint:recommended` 成为一组会随版本进化的基础规则。

```js
extends: ['eslint:recommended']
```

### 7 跟上可选链

2020 的 7 能解析可选链这类语法，报告格式也在这一代定型。

```js
const city = user?.address?.city;
```

## 初级

### 8 的文件名就是 .eslintrc

2021 的 8 是 `eslintrc` 的成熟期，打开旧仓库先看有没有 `.eslintrc.cjs` 这类文件。

```js
// 文件名是 .eslintrc.cjs
module.exports = {
  root: true,
  extends: ['eslint:recommended'],
  rules: { 'no-console': 'warn' },
};
```

### 8 已在 2024-10 停止维护

表里的 **2024-10 EOL** 表示 8 不再收安全修复，新项目按 9 的 `eslint.config.js` 写。

```bash
npx eslint --version
```

### extends 是 8 的文档用语

`eslint:recommended`、`plugin:react/recommended` 出现在 `extends` 数组里时，你在看 8 的文档。

```js
extends: ['eslint:recommended', 'plugin:react/recommended']
```

### 9 默认不读那份旧文件

人在 9 上改 `.eslintrc.cjs`，命令却在读 `eslint.config.js`，改动不会进这次检查。

```bash
npx eslint src
```

### 包表的第一行对的是 8

`eslint` 8 搭配 `.eslintrc.*`，React 插件要去看标着 8 的老文档。

```js
plugins: ['react']
```

## 中级

### 9 和 typescript-eslint v8 放在一起

包表第二行：`eslint` 9 用 `eslint.config.js`，TypeScript 规则用 **typescript-eslint v8**。

```js
import tseslint from 'typescript-eslint';

export default [...tseslint.configs.recommended];
```

### @eslint/js 提供 9 的推荐集

`js.configs.recommended` 就是包表里 `@eslint/js` 那一行，用来代替 8 的 `eslint:recommended`。

```js
import js from '@eslint/js';

export default [js.configs.recommended];
```

### hooks 插件跟着 React 版本

`eslint-plugin-react-hooks` 要新到认识 React 19.2 的 `useEffectEvent`，插件版本跟 React 走。

```js
const onSave = useEffectEvent(() => {
  save(id);
});
```

### 格式规则用最后一行那个包关掉

`eslint-config-prettier` 关掉和 Prettier 冲突的格式规则，所以它在配置数组的最后。

```js
import prettier from 'eslint-config-prettier';

export default [js.configs.recommended, prettier];
```

### 引号和分号只留格式化

ESLint 和 Prettier 同时管引号、分号时，保存会把同一行改两次；保存时只跑一个格式化器。

```js
const user = { name: 'Ada' };
```

### 本仓库根上没有 eslint.config.js

应用检查是 `pnpm lint`（Oxlint），规则名和表里这些 ESLint 名字相通，级别写在各 app 的 `.oxlintrc.json`。

```bash
pnpm lint
```

### 同一主版本只留一份会被读到的配置

8 的 `.eslintrc.*` 和 9 的 `eslint.config.js` 不要各写一份又同时生效，先用 `--version` 决定留哪一个。

```bash
npx eslint --version
```

## 高级

### 留着旧文件时有两条路

8 已经 EOL 的仓库，要么整份迁到 `eslint.config.js`，要么显式装 9 的兼容包去读 `.eslintrc.*`。

```bash
npx eslint src
```

### 兼容包只用于过渡

装上兼容包之后，9 才会读取 `.eslintrc.*`；新项目直接写 `eslint.config.js`。

```js
export default [
  { rules: { eqeqeq: 'error' } },
];
```

### 版本对齐之后再写自定义规则

自定义规则依赖「命令读到的就是你改的那份配置」，主版本和文件名对上再写 `context.report`。

```js
create(context) {
  return {
    DebuggerStatement(node) {
      context.report({ node, message: '不要提交 debugger' });
    },
  };
}
```

### 警告也可以变成失败

`npx eslint . --max-warnings 0` 在已对齐的配置上检查，还有 warn 时退出码不是 0。

```bash
npx eslint . --max-warnings 0
```

### 本仓库不跑这行 ESLint

根脚本是 `pnpm lint`，它经由 turbo 跑各 app 的 Oxlint，不会去执行上面的 `npx eslint`。

```json
"lint": "turbo run lint --filter=./apps/console/*"
```

### 升级 9 时连同解析器一起换

8 的 `parser: '@typescript-eslint/parser'` 在 9 里放到 `languageOptions.parser`，并改用 typescript-eslint v8 的推荐配置。

```js
{
  languageOptions: {
    parser: tseslint.parser,
  },
}
```

## 看完你应该能

- 用 `npx eslint --version` 对上表里的 8 还是 9
- 说出 9.0（2024-04）默认读 `eslint.config.js`，8 在 2024-10 EOL
- 把 `@eslint/js`、typescript-eslint v8、`eslint-config-prettier` 和 ESLint 9 放在一起
- 确认 hooks 插件认得当前 React，包括 19.2 的 `useEffectEvent`
- 看见 `.eslintrc.*` 就去查 8 的文档，看见 `eslint.config.js` 就按 9 改
- 知道本仓库日常是 `pnpm lint`，格式规则不交给 ESLint
