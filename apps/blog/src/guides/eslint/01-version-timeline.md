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

Oxlint 的规则 id 大量沿用 ESLint 社区的名字（`no-unused-vars`）。先把上面两张表对上，再读 Oxlint 文档会快很多。

## 入门

表里和你有关的是最后一行：从 2024-04 起，ESLint 9 默认读 `eslint.config.js`。更早的 `.eslintrc.*` 要装兼容包才会被 9 读取。

先看本机版本：

```bash
npx eslint --version
```

打出来的主版本号去对表。是 9，就按 Flat Config 配；是 8，就继续用 `.eslintrc.*`，并记住它已在 2024-10 停止维护。

## 初级

每天打开旧仓库，先看文件名，再决定读哪一列文档。

```js
// 文件名是 .eslintrc.cjs 时，这是 8 的写法
module.exports = {
  root: true,
  extends: ['eslint:recommended'],
  rules: { 'no-console': 'warn' },
};
```

`extends` 里的 `eslint:recommended`、`plugin:react/recommended` 是 8 的文档用语。9 不靠子目录里再放一份配置去合并，所以上面这种文件在 9 里默认不生效。

最常见的错法：人在 9 上改 `.eslintrc.cjs`，命令却在读 `eslint.config.js`，改了像没改。先看 `--version`，再改那一个会被读到的文件。

## 中级

配项目时把包的主版本对齐，格式规则单独交给 Prettier。

```js
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';

export default [
  js.configs.recommended,
  prettier,
];
```

`@eslint/js` 提供 9 的官方推荐集。`typescript-eslint` 用 v8，和 ESLint 9 一起装。`eslint-config-prettier` 放在数组后面，把 ESLint 里的格式规则关掉。React 19.2 要配认得出 `useEffectEvent` 的 `eslint-plugin-react-hooks`，插件版本跟着 React 走。

两套都开的情况要避开：ESLint 8 和 9 不要在同一个项目里各写一份配置同时生效。格式上也不要让 ESLint 和 Prettier 一起管引号、分号。保存时只跑一个格式化器。本仓库应用检查走 Oxlint，根上没有 `eslint.config.js`。

## 高级

8 已经 EOL。还留着 `.eslintrc` 的仓库，要么整份迁到 `eslint.config.js`，要么显式装 9 的兼容包。兼容包只为了过渡，新项目不必上。

自定义规则、把 warn 也当成 CI 失败，都建立在版本已经对齐之后。版本表对上之前，这些可以先不碰，现在用不上也没关系。

```bash
npx eslint . --max-warnings 0
```

这条要求当前目录按已对齐的配置检查，有 warn 也失败。本仓库的应用检查命令是 `pnpm lint`，不会去跑这行。

## 看完你应该能

- 用 `npx eslint --version` 对上 8 还是 9
- 看见 `.eslintrc.*` 就去查 8 的文档，看见 `eslint.config.js` 就按 9 改
- 把 `typescript-eslint` v8、`@eslint/js`、`eslint-config-prettier` 和 ESLint 9 放在一起
- 确认 hooks 插件认得当前 React（含 19.2 的 `useEffectEvent`）
- 知道 8 已在 2024-10 EOL，迁移完成前不必先写自定义规则
