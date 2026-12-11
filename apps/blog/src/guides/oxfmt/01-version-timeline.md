# 1. Oxfmt 版本

Oxfmt 随 Oxc 工具链发版。0.x、0.4x 仍可能改默认值。本仓库锁 `oxfmt ^0.42.0`。

它的目标：在 Prettier 3 的结果上尽量让 diff 小，从 Prettier 迁过来时主要改命令行。不能保证 100% 字节级一致。注释怎么折行、一些边角语法，仍可能不同。

语言覆盖：JS、TS、JSON、Markdown 等，以当前版本为准。Svelte 等是后加的。CSS 本仓库仍用 Stylelint，不是 Oxfmt 一家包办。

## 入门

它管排版，不管变量有没有用、hooks 依赖对不对。那些是 Oxlint 的事。CSS / SCSS 走 `pnpm lint:style`。

```bash
pnpm exec oxfmt --version
```

打出来的版本落在 `^0.42.0` 这一档即可。0.x 还可能改默认值，所以仓库把版本写进依赖，不跟着最新版漂。

## 初级

和 Prettier 3 对齐的结果，每天就是这些可见的改动。

```js
const user = { name: 'Ada', role: 'dev' };
```

单引号、分号、运算符两侧的空格，来自 `singleQuote`、`semi` 和默认空格。这是排版。

```js
const user = {
  name: 'Ada',
  role: 'dev',
};
```

多行对象最后一项后面的逗号，对应 `trailingComma: "all"`，和 Prettier 3 的默认相同。

最常见的惊吓是第一次格式化：双引号整文件换成单引号，diff 铺满。代码行为没变。看 diff 时先确认是不是只有引号和空白。

## 中级

本仓库已经迁完。根 `package.json` 的 `format` 是 `oxfmt`，devDependencies 里没有 prettier。配置在根的 `.oxfmtrc.json`，不在各个 app 里再放一份 Prettier。

什么时候用 Oxfmt：保存和 `pnpm format` 都要统一 JS/TS/JSON/Markdown 的样子。

什么时候不要两个都开：不要再装 Prettier，也不要在编辑器里让 Prettier 和 Oxfmt 都在保存时写文件。CSS 继续交给 Stylelint，不要指望 Oxfmt 把 `.scss` 的规则也检查了。Vite+ 可以把 Oxc 工具收成 `vp check`。本仓库是分开的：`pnpm format` 与 `pnpm lint`。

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

这是和 Prettier 3 对齐的核心值，也是本仓库文件里的取值。`proseWrap` 等其余键在配置那一篇。

## 高级

0.4x 若改了默认值，锁着 `^0.42.0` 的仓库不会无声跟着变。升级小版本后跑一次 `pnpm format`，看 git diff 是不是只剩边角。注释折行、少见语法对不齐 Prettier 时，以本仓库这份配置的结果为准，不必为了字节相同退回 Prettier。

命令行可以把 Prettier 配置迁到 `.oxfmtrc.json`：

```bash
oxfmt --migrate prettier
```

本仓库已经手写好配置，没有 prettier 可迁。这条现在用不上也没关系。

CI 只检查时用 `oxfmt --check`。未格式化则退出码非 0。和「版本锁哪一档」无关，版本先锁住，检查才稳定。

## 看完你应该能

- 用 `pnpm exec oxfmt --version` 对上 `^0.42.0`
- 认出单引号、分号、多行尾逗号是 Prettier 3 那一套
- 说明本仓库 `pnpm format` 就是 oxfmt，根上没有 prettier
- 把 CSS 留给 `pnpm lint:style`，保存时不再开 Prettier
- 知道 `--migrate prettier` 和字节级一致都不是当前要做的事
