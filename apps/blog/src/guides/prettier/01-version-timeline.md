# 1. Prettier 版本时间线

| 版本 | 时间 | 一句话 |
| --- | --- | --- |
| 1.x | 2017 | 爆红；少配置 |
| **2.0** | 2020 | `--end-of-line`、更好的 TS |
| **3.0** | 2023-07 | **纯 ESM**、默认 `trailingComma: "all"`、插件 API 不兼容 2 |

## 入门

表上和日常有关的是 3.0：2023-07 发布，默认尾逗号改成 `all`（函数参数也算），插件接口和 2 不兼容。1.x 在 2017 靠「少配置」流行。2.0 在 2020 补上 `--end-of-line`，TypeScript 也更好。

先看版本：

```bash
npx prettier --version
```

主版本是 3，就按下面的 ESM 和尾逗号来。本仓库格式化不走这条命令，根脚本 `pnpm format` 是 oxfmt，选项按 Prettier 3 这一套锁的。

## 初级

3 的默认尾逗号会动到多行参数和多行对象。

```js
const user = {
  name: 'Ada',
  role: 'dev',
};
```

最后一项 `role` 后面有逗号。这是 3 的默认 `trailingComma: "all"`，不是谁手滑多打了一个。

2 升级到 3 之后，旧插件常常直接挂掉，要换成标明兼容 3 的版本。最常见的错是仓库还留着 2 的插件，一跑就报插件接口不兼容。先对 `--version`，再升插件，不要先改业务代码。

## 中级

3 是纯 ESM。在 CommonJS 文件里 `require('prettier')` 要小心。配置可以写成 `prettier.config.cjs`，或在 `"type": "module"` 的包里用 `.js`。也仍然可以是 `.prettierrc`、`.prettierrc.json`，或 `package.json` 里的 `"prettier"` 字段。一个项目只留一种，避免两份选项各写各的。

和 ESLint 一起用时，格式只留 Prettier。`eslint-config-prettier` 关掉 ESLint 的格式规则。保存时只绑定一个格式化器。本仓库已经不用 Prettier：根上 `pnpm format` 是 oxfmt，`.oxfmtrc.json` 里是同一类键。不要把 Prettier 再装回来，在保存时和 Oxfmt 各改一次。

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

这些值就是本仓库 Oxfmt 的核心选项。`trailingComma: "all"` 和 Prettier 3 的默认一致。

## 高级

换行、插件、ESM 对齐之后，CI 才有意义。有人还在争论要不要分号时，先把上表的版本锁住，不必先写忽略规则或自定义插件。那些现在用不上也没关系。

```bash
npx prettier --check src
```

有文件不符合配置时退出码不是 0。本仓库检查格式用的是 oxfmt 的 `--check`，不是这行。

## 看完你应该能

- 用 `npx prettier --version` 分清 2 和 3
- 认出多行结构末尾的逗号来自 3 的默认 `all`（2023-07）
- 选一种配置文件名：`.prettierrc.json` 或 `prettier.config.cjs`
- 把核心选项配成和本仓库 Oxfmt 相同，并只留一个格式化器
- 知道 2 的插件不能直接用在 3 上，CI 的 `--check` 可以后补
