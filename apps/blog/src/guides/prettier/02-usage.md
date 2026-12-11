# 2. 用法与分工

Prettier 把语法树再打印成代码。能改的选项很少。争论要不要分号没有技术结论，锁死一份配置，让全仓库同一副面孔即可。本仓库的格式化是 Oxfmt，键和 Prettier 相同。

## 入门

它管排版：空格、换行、引号、分号、尾逗号、一行大约多长。

它不管对错：变量有没有用到、`==` 还是 `===`、hooks 依赖、类型里的 `any`。那些是 ESLint 或 Oxlint 的事。

```bash
npx prettier --write .
```

命令成功后，被改写的文件按同一套规则排好，逻辑不变。

## 初级

常见就这几项。本仓库 Oxfmt 的取值写在第三列，没写进配置的键按 Prettier 的默认。

| 选项 | 常见值 | 本仓库 Oxfmt |
| --- | --- | --- |
| `printWidth` | 80/100/120 | 120 |
| `tabWidth` | 2 | 2 |
| `semi` | true | true |
| `singleQuote` | true | true |
| `trailingComma` | all（3 默认） | all |
| `endOfLine` | lf | lf |
| `arrowParens` | always | （Ox 跟 Prettier 默认） |

```js
const user = { name: 'Ada' }
```

`semi: true` 会在这句末尾补上分号。

```js
const user = { name: "Ada" };
```

`singleQuote: true` 会把 `"Ada"` 收成 `'Ada'`。

```js
const user = {
  name: 'Ada',
  role: 'dev',
};
```

`trailingComma: "all"` 在多行对象、多行数组、多行函数参数的最后一项后面加逗号。

```js
const label =
  user.firstName + ' ' + user.lastName + ' ' + user.title + ' ' + user.team;
```

`printWidth: 120` 表示大约超过 120 列就换行。本仓库也是 120，比常见的 80 宽。

`tabWidth: 2` 是缩进两个空格。`arrowParens` 不写时按 Prettier 默认 `always`：只有一个参数的箭头函数也加括号。Oxfmt 跟这个默认。

最常见的麻烦是换行符。Windows 上文件往往是 CRLF，仓库要 `lf`。一次格式化会让整份文件都进 diff。把 `endOfLine` 锁成 `lf`，编辑器也按 LF 保存，diff 里就只剩真正的改动。

## 中级

项目根放一份配置。文件名可以是 `.prettierrc`、`.prettierrc.json`、`prettier.config.mjs`，或 `package.json` 的 `"prettier"` 字段。下面这份和本仓库 Oxfmt 的核心值相同：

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

和 ESLint 的分工：Prettier 改空白、换行、引号；ESLint 查对错、hooks、未使用变量。装上 `eslint-config-prettier`，放在 ESLint 配置的最后，把 `indent`、`quotes`、`semi` 这类格式规则关掉。两个都开，保存时会来回改同一行。

编辑器同样只留一个格式化器。VS Code / Cursor 安装扩展 `esbenp.prettier-vscode`，默认格式化器只指到它。保存时由 Prettier 改排版。检查用另一条命令，不要在同一次保存里再跑 Oxfmt。本仓库若已经把默认格式化器指到 Oxfmt，就不要再打开 Prettier 的 format on save。

配好后用一个文件确认分工。先写成双引号、句末不写分号，再对这个文件执行 `npx prettier --write`。引号和分号会被改掉，变量名不动。接着跑 ESLint：未使用变量该报还报，不会因为已经格式化就消失。若 ESLint 也开始改引号，就是 `eslint-config-prettier` 没有放在配置数组的最后。

一个仓库只留一种配置文件。`.prettierrc.json` 和 `package.json` 里的 `"prettier"` 字段不要各写一套。Prettier 按查找顺序只稳定采用其中一份，另一份会像没写过。

什么时候用 Prettier：仓库还没有 Oxfmt，需要把排版锁死。

什么时候不要两个都开：本仓库根脚本 `pnpm format` 就是 oxfmt，根 devDependencies 里没有 prettier。`.oxfmtrc.json` 的键就是上面这几项，另外还有 `proseWrap: "never"` 和 `ignorePatterns`。再装 Prettier，保存时就会有两个格式化器抢同一份文件。

`printWidth` 用 120 是本仓库的选择，不是 Prettier 的默认 80。已经按 120 排过的仓库，不要再改回 80，否则大量换行会进 diff，逻辑却一点没变。先把分号和引号锁住，行宽维持 120。

改完配置再对 `src` 跑一次 `--write`，确认 diff 里只剩排版。

## 高级

不参与格式化的路径写在 `.prettierignore`，一行一个路径。构建目录 `dist`、锁文件 `pnpm-lock.yaml` 都适合放进去。`#` 开头是注释。这个文件和 ESLint 的 `ignores` 各管各的：格式化跳过 `dist`，检查仍然扫 `src`。

想先看会改哪些文件、先不写回：

```bash
npx prettier --list-different src
```

这里列出的是「排版还没对齐」的路径。它不报告未使用变量。那部分仍交给 ESLint 或本仓库的 `pnpm lint`。

忽略文件写错时，`--check` 会突然变绿，因为该查的文件被跳过了。改完 `.prettierignore` 用上面的命令看一眼 `src` 是否仍在范围内。`dist` 和锁文件消失是预期，业务源码消失就要把那一行删掉。

CI 只检查、不写回：

```bash
npx prettier --check src
```

有文件还没格式化时退出码不是 0，流水线失败。本地用 `--write` 改文件，流水线用 `--check`。本仓库没有 prettier 脚本，对应的检查是 `oxfmt --check`。

编辑器可以写成：

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode"
}
```

`defaultFormatter` 只留这一个。若改成 Oxfmt 的格式化器，就把 Prettier 从保存动作里拿掉。两行都设成「保存时格式化」，文件会被写两遍。

自定义插件（例如某种模板语言）跟 Prettier 3 的插件 API 绑定。2 的插件不能直接用。业务仓库多数只用内置语言，插件现在用不上也没关系。

从 Prettier 迁到本仓库这种 Oxfmt：把 `.prettierrc` 里的键抄进 `.oxfmtrc.json`，跑一次 `pnpm format`，看 diff 是不是只剩注释折行之类的边角。然后去掉 Prettier 依赖。若 ESLint 已经不再管格式，`eslint-config-prettier` 也可以去掉。本仓库这一步已经做完。

`--check` 和 `--write` 不要用反。`--write` 会改文件。流水线机器上改完的内容不会自己变成一次提交。CI 只跑 `--check`，自己电脑用 `--write`，或交给保存时的那一个格式化器。两边读同一份配置，结果才一致。

`.prettierignore` 写宽了，`--check` 会跳过路径，CI 一直通过，编辑器里打开仍是旧排版。改完忽略列表后，对一个 `src` 里的文件再跑一次 `--check`，确认它还在检查范围内。忽略管的是「谁不参与重排」，不管变量用没用到。

## 看完你应该能

- 跑 `npx prettier --write .`，看到引号、分号、尾逗号被统一
- 把 `printWidth`、`semi`、`singleQuote`、`trailingComma`、`endOfLine` 锁成和本仓库一样
- 用 `eslint-config-prettier` 关掉 ESLint 的格式规则，保存时只留一个格式化器
- 写 `.prettierignore`，把 `dist` 和 `pnpm-lock.yaml` 排除
- 知道 CI 用 `--check`，本仓库实际命令是 `pnpm format` 和 `oxfmt --check`
