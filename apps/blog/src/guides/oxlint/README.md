# Oxlint

**定位：** Oxc 家族的检查器，用 Rust 实现最常用的 ESLint 规则，大约快 10 到 100 倍。本仓库根依赖 `oxlint ^1.57.0`。各 app 有自己的 `.oxlintrc.json`。根脚本 `pnpm lint` 通过 turbo 跑这些 app。

官方：[oxc.rs/docs/guide/usage/linter](https://oxc.rs/docs/guide/usage/linter.html)

**怎么读**

| | 文档 |
| --- | --- |
| 1 | [版本与边界](./01-version-timeline.md) |
| 2 | [配置与本仓库](./02-usage.md) |

## 入门

这一步只要会分工：Oxlint 管对错，排版交给 Oxfmt。它读的是 Oxc 自己的语法树，规则名尽量和 ESLint 相同，所以报错里会看到 `eslint(...)`。

```bash
pnpm oxlint
```

出现 error 时退出码不是 0。只有 warning 时命令仍然成功。

## 初级

读 [版本与边界](./01-version-timeline.md)。这一步只要知道：它跟着 Oxc 发版，主版本还在 0.x / 1.x 里迭代，本仓库锁在 `^1.57.0`。它自己实现规则，不能把任意稳定的 ESLint 插件当成正式依赖。

每天最常见的一条：

```js
const name = 'Ada';
```

输出里的规则名是 `eslint(no-unused-vars)`：变量声明了没有读取。只有这条警告时，退出码仍是 0。

## 中级

读 [配置与本仓库](./02-usage.md)。这一步只要会看各 app 的 `.oxlintrc.json`：`plugins` 一旦写了，就替换默认插件列表。本仓库是空数组。格式不要再在这里开一套引号和分号。

根上的全量检查：

```bash
pnpm lint
```

这是 `turbo run lint --filter=./apps/*`。各 app 的 `lint` 脚本调用 oxlint，多数带 `--fix`。`--fix` 只改规则允许自动改的代码，不负责整份排版。排版用 `pnpm format`。

## 高级

忽略生成目录、把 warn 变成 CI 失败、实验中的 `jsPlugins`，知道边界即可。现在用不上也没关系。

```bash
pnpm oxlint --max-warnings 0
```

警告数量超过 0 时退出码变成非 0。本仓库的 `pnpm lint` 没有加这个参数。

## 看完你应该能

- 说出 Oxlint 管对错、Oxfmt 管排版，保存时只跑一个格式化器
- 跑 `pnpm oxlint`，分清 warning 成功、error 失败
- 对上本仓库版本 `^1.57.0`，以及规则名和 ESLint 相同
- 读懂 app 里那份 `.oxlintrc.json`，知道空的 `plugins` 会换掉默认插件
- 用 `pnpm lint` 检查各 app，需要时再加 `--max-warnings 0`
