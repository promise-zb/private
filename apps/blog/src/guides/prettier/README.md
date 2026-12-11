# Prettier

**定位：** 意见很固定的格式化工具。它把代码解析成语法树，再按同一套规则打印回来。它几乎不讨论「这种空格算不算错」，只让整个仓库长得一样。本仓库的格式化已经换成 **Oxfmt**，选项刻意和 Prettier 对齐。

官方：[prettier.io](https://prettier.io/)

**怎么读**

| | 文档 |
| --- | --- |
| 1 | [版本](./01-version-timeline.md) |
| 2 | [用法与和 ESLint 分工](./02-usage.md) |

## 入门

这一步只要会分工：Prettier 管排版，ESLint / Oxlint 管对错。保存时只跑一个格式化器。

```bash
npx prettier --write .
```

它按配置把当前目录里的文件重写，成功后这些文件就是同一套排版。

## 初级

读 [版本](./01-version-timeline.md)。这一步只要知道自己在用 3 还是 2：3 从 2023-07 起默认 `trailingComma` 为 `all`，并且是纯 ESM。

每天会碰到的一个结果：

```js
const user = { name: 'Ada', role: 'dev' };
```

双引号会变成单引号，句末补上分号。这是排版，变量名对不对它不管。

## 中级

读 [用法与和 ESLint 分工](./02-usage.md)。这一步只要会把少数几个选项锁死，并用 `eslint-config-prettier` 关掉 ESLint 的格式规则。

本仓库不跑 Prettier。根脚本 `pnpm format` 调用的是 oxfmt，键名和这里同一套：`printWidth` 120、`tabWidth` 2、`semi` true、`singleQuote` true、`trailingComma` all、`endOfLine` lf。不要再装一个 Prettier 在保存时改第二遍。

## 高级

忽略文件、`--check` 让 CI 失败、编辑器只绑定一个格式化器，知道即可。还没接流水线时，用不上也没关系。

```bash
npx prettier --check src
```

有文件还没格式化时，退出码不是 0。

## 看完你应该能

- 用一句话分清 Prettier 管排版、ESLint 管对错
- 跑 `npx prettier --write .`，看见图引号和分号被统一
- 对照 3.0（2023-07）记住默认尾逗号是 `all`
- 配一份和本仓库 Oxfmt 相同的核心选项，并关掉 ESLint 的格式规则
- 确认保存时只有一个格式化器，CI 用 `--check` 可以以后再加
