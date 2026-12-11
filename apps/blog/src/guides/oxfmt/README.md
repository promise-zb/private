# Oxfmt

**定位：** Oxc 家族的格式化。配置和 Prettier 高度同形，速度按原生实现来。本仓库根依赖 `oxfmt ^0.42.0`，根脚本 `pnpm format`，配置是仓库根的 `.oxfmtrc.json`。

文档：[oxc.rs](https://oxc.rs/) 的 formatter 章节（随发版更新）。

**怎么读**

| | 文档 |
| --- | --- |
| 1 | [版本](./01-version-timeline.md) |
| 2 | [配置与本仓库](./02-usage.md) |

## 入门

这一步只要会分工：Oxfmt 管排版，Oxlint 管对错。CSS 不归它，本仓库 CSS 用 Stylelint（`pnpm lint:style`）。

```bash
pnpm format
```

根脚本就是 `oxfmt`。它按 `.oxfmtrc.json` 把文件重写，`--write` 是默认行为。

## 初级

读 [版本](./01-version-timeline.md)。这一步只要知道锁的是 `^0.42.0`，目标是和 Prettier 3 的结果少 diff，不能保证每个字节都一样。

每天会看见的一种改写：

```js
const user = { name: 'Ada', role: 'dev' };
```

双引号变成单引号，运算符两边补上空格，句末加上分号。逻辑没变。

## 中级

读 [配置与本仓库](./02-usage.md)。这一步只要会改根上那一份 `.oxfmtrc.json`，并且保存时只绑定这一个格式化器。不要再开 Prettier。

核心值和 Prettier 同一套名字：`printWidth` 120、`tabWidth` 2、`semi` true、`singleQuote` true、`trailingComma` all、`endOfLine` lf。

## 高级

`ignorePatterns`、JSON5 的 `overrides`、CI 的 `oxfmt --check`，知道即可。还没有流水线时，用不上也没关系。

```bash
oxfmt --check
```

有文件不符合配置时退出码不是 0，并且不会把文件写回去。

## 看完你应该能

- 说出 Oxfmt 管排版、Oxlint 管对错、Stylelint 管 CSS
- 跑 `pnpm format`，看到引号和分号被收成仓库的样子
- 对上 `^0.42.0`，并知道和 Prettier 3 只求 diff 小，不求字节相同
- 改 `.oxfmtrc.json` 里那几个键，保存时不再开第二个格式化器
- 用 `oxfmt --check` 让未格式化的文件在 CI 里失败
