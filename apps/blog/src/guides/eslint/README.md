# ESLint

**定位：** JS/TS 的代码质量。它抓 bug，以及风格里能分对错的部分，例如 React hooks。本仓库各应用的检查已经换成 **Oxlint**。学 ESLint，是为了读得懂规则名和插件，也知道哪些场景 Oxlint 还覆盖不了。

官方：[eslint.org](https://eslint.org/) · 现默认大版本 **9（Flat Config）**

**怎么读**

| | 文档 |
| --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) |
| 2 | [规则、插件、Flat Config](./02-concepts.md) |

## 入门

这一步只要会一句话：ESLint 管对错，分号、引号、换行不是它的活。排版交给 Prettier，或本仓库的 Oxfmt。

最小命令：

```bash
npx eslint src
```

有 error 时，命令以非 0 退出，终端按文件列出规则名和行号。

## 初级

读 [版本时间线](./01-version-timeline.md)。这一步只要会对上号：9 用 `eslint.config.js`，8 用 `.eslintrc.*`，8 在 2024-10 结束维护。

每天先认识这一条：

```js
const name = 'Ada';
```

`no-unused-vars` 会指出 `name` 声明了却没有读取。这是最常见的一条。

## 中级

读 [规则、插件、Flat Config](./02-concepts.md)。这一步只要会配项目：一份数组配置，最后用 `eslint-config-prettier` 关掉格式规则。

保存时只跑一个格式化器。ESLint 和 Prettier 不要同时管缩进、引号、分号。本仓库根上没有 `eslint.config.js`，日常检查是 `pnpm lint`（Oxlint）。同一批「变量没用到」不必两套都开。

## 高级

仍在概念那一篇的后半。自定义规则、`ignores`、CI 里的 `--max-warnings 0`，知道它们解决什么即可。公司还没有自己的规则时，用不上也没关系，可以先跳过。

```bash
npx eslint . --max-warnings 0
```

还有 warn 时退出码也不是 0，流水线会失败。本仓库没有这条脚本。

## 看完你应该能

- 说出 ESLint 管对错，排版交给 Prettier 或 Oxfmt
- 跑 `npx eslint src`，凭退出码判断有没有 error
- 对照时间线，区分 Flat Config 和 `.eslintrc`
- 写一份把 `eslint-config-prettier` 放在最后的配置
- 指出本仓库日常检查是 `pnpm lint`，不是根上的 ESLint
