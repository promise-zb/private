# 2. 配置与本仓库

各 app 一份 `.oxlintrc.json`，例如 `apps/console/main/.oxlintrc.json`。admin、agent、blog、login、main、resume、skill、utils，以及微应用模板，内容相同。根上 `pnpm lint` 经 turbo 调到各 app 的 `lint` 脚本。排版用 `pnpm format`（oxfmt）。检查管对错，引号和分号只交给格式化。保存时只跑这一个格式化器。

## 入门

### 它管会写错的代码

没用到的变量、不该出现的 `console`、给 `const` 重新赋值，以及你在 `rules` 里点成 error 的那些名字，都在这里看。

```js
const name = 'Ada';
```

### 它不管怎么排版

引号、分号、行宽、换行是 LF 还是 CRLF，交给根上的 `.oxfmtrc.json`。

```bash
pnpm format
```

### 有 error 时退出码不是 0

只有 warning 时命令成功，终端仍会把警告打出来。

```bash
pnpm oxlint
```

### 警告那一行和错误那一行长相不同

警告以 `!` 开头时退出码仍可以是 0；错误以 `x` 开头时退出码不是 0。

```bash
pnpm oxlint src
```

### 默认这三种都是警告，退出码是 0

未使用变量、`console.log`、重新赋值 `const`，在当前这份配置和默认 correctness 下都不会让命令失败。

```js
const name = 'Ada';
console.log(user);
const count = 1;
count = 2;
```

## 初级

### 级别和 ESLint 同一套词

`off` 或 `allow` 关掉，`warn` 不影响退出码，`error` 或 `deny` 让命令失败；也可以写成 0、1、2。

```json
{ "rules": { "no-console": "warn" } }
```

### 带选项时用数组

第一项是级别，后面是这条规则自己的选项。

```json
{ "rules": { "eslint/no-unused-vars": ["warn", { "argsIgnorePattern": "^_" }] } }
```

### eslint/no-unused-vars 就是输出里的那条

配置名带插件前缀，终端写成 `eslint(no-unused-vars)`，`name` 没有任何读取。

```js
const name = 'Ada';
```

### no-console 在本仓库是 warn

帮助文本会建议删掉这句，命令不会因此失败。

```js
console.log(user);
```

### 重新赋值 const 不必在 rules 里再写一遍

它来自默认的 correctness，实测是警告，退出码 0。

```js
const count = 1;
count = 2;
```

### debugger 同样按默认警告出现

这句会留到构建结果里，默认作为警告打出来。

```js
debugger;
```

### 参数改成下划线开头就放过

输出里会写 unused variables should start with a `_`，只有警告、退出码是 0 时，检查算通过。

```js
function onClick(_event) {
  close();
}
```

### --fix 修的是规则允许的那一点

各 app 里除了 resume，`lint` 都是 `oxlint --fix`；resume 是 `oxlint`。

```json
"lint": "oxlint --fix"
```

### --fix 不重排版

整份文件的引号、分号、行宽用 `pnpm format`。

```bash
pnpm format
```

### --quiet 只留错误

警告不再打印；本仓库脚本没有加这个参数，所以警告仍然会在终端里出现。

```bash
pnpm exec oxlint --quiet src
```

## 中级

### 本仓库各 app 的文件就是这一份

`$schema` 只给编辑器提示，`globals` 和 `ignorePatterns` 都是空的，`rules` 里点名的级别盖过类别的默认。

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": [],
  "categories": {},
  "rules": {
    "no-console": "warn",
    "no-empty-sequence": "error",
    "eol-last": "error",
    "eslint/no-unused-vars": "warn"
  },
  "globals": {},
  "ignorePatterns": []
}
```

### plugins 一旦写出来就替换默认列表

schema 的说明是：设置这个字段会覆盖基础插件集合，数组里要放上你想用的全部插件。

```json
{ "plugins": [] }
```

### 空数组表示不用那一批默认插件

命令行帮助里，typescript、unicorn、oxc 默认是开的；写成 `[]` 之后按这份空列表来，核心 correctness 还在，所以仍看得到未使用变量和重新赋值 `const`。

```bash
pnpm exec oxlint --help
```

### 要 hooks 就把 react 写进数组

React 插件默认关闭，打开后是 hooks 规则的一个子集，和 `eslint-plugin-react-hooks` 不是逐条相同，本仓库当前是空数组。

```json
{ "plugins": ["react"] }
```

### categories 可以整组改级别

空对象表示不在这里改，`rules` 里的单条会盖过同名规则的类别级别。

```json
{
  "categories": { "correctness": "warn" },
  "rules": { "eslint/no-unused-vars": "error" }
}
```

### 组名就这几个

correctness、suspicious、pedantic、perf、style、restriction、nursery，`all` 只在命令行里表示除 nursery 以外的各类，并且不会自动打开插件。

```bash
pnpm exec oxlint -D correctness src
```

### style 整组容易和 Oxfmt 抢排版

本仓库没有把 `style` 打开，引号、分号、缩进交给 `pnpm format`。

```json
{ "categories": {} }
```

### 当前这版不会按 eol-last 报错

`rules` 里写了 `"eol-last": "error"`，文件末尾没有换行时，命令仍是 0，不要靠这个名字做门禁。

```json
"eol-last": "error"
```

### 当前这版也不会按 no-empty-sequence 报错

`foo, bar;` 报的是 `no-unused-expressions` 警告，不是 `no-empty-sequence` 错误。

```js
foo, bar;
```

### 把 eqeqeq 设成 error 后，== 以 1 退出

这是「让某一条在检查里失败」的改法，本仓库点名的 `no-console` 和未使用变量仍是 warn，只有它们时门禁通过。

```js
if (count == 1) {
  start();
}
```

### TypeScript 走 Oxc 的解析

不必再装 `@typescript-eslint/parser`，本仓库这份文件没有开 `options.typeAware`。

```bash
pnpm exec oxlint -c .oxlintrc.json src
```

### 打印生效配置时不跑检查

在对应的 app 目录执行，输出很长时先找 `no-console` 和 `no-unused-vars`，打印结果里的名字可能不带 `eslint/` 前缀，和源文件里的 `eslint/no-unused-vars` 是同一条。

```bash
pnpm exec oxlint --print-config -c .oxlintrc.json src
```

### 配置里有、打印结果里没有的名字就没生效

`eol-last`、`no-empty-sequence` 如果打印结果里没有，就说明这条名字当前没挂上规则，门禁不要依赖它们。

```bash
pnpm exec oxlint --print-config -c .oxlintrc.json src
```

### 根命令扫的是 apps

`pnpm lint` 等于 `turbo run lint --filter=./apps/console/*`，backend 自己的 `package.json` 里有 `oxlint --fix src`，不在这条根脚本的 filter 里。

```json
"lint": "turbo run lint --filter=./apps/console/*"
```

### 提交前 lint-staged 丢掉文件列表

turbo 的 lint 不接受文件参数，所以 `configs/lintstagedrc.mjs` 用函数调用 `pnpm lint`，一次把各 app 扫完。

```js
'**/*.{js,jsx,ts,tsx,vue}': () => 'pnpm lint',
```

### CSS 不归 Oxlint

同一份 lint-staged 里，CSS 变更还会再跑 `pnpm lint:style`，样式规则看 Stylelint。

```bash
pnpm lint:style
```

## 高级

### ignorePatterns 相对这份配置文件

当前各 app 是 `[]`，生成目录和构建目录要跳过时写成 glob。

```json
{
  "ignorePatterns": ["**/gen/**", "dist/**"]
}
```

### 命令行还可以追加忽略

`--ignore-pattern` 在配置之外再加一条；`--ignore-path` 指定一份忽略文件，本仓库脚本没有加这些参数。

```bash
pnpm exec oxlint --ignore-pattern "**/gen/**" src
```

### 能关一条就不要关整个插件

只想放过 `no-console`，把那一条改成 `off`，`plugins` 保持你本来要的名单。

```json
{ "rules": { "no-console": "off" } }
```

### overrides 按 files 换一组规则

测试文件单独放宽时，`files` 是必填的，里面的 `rules` 只作用在这些 glob 上，本仓库的文件没有 `overrides`。

```json
{
  "overrides": [
    {
      "files": ["**/*.test.ts"],
      "rules": { "no-console": "off" }
    }
  ]
}
```

### globals 补单个全局变量

空对象表示不额外加减，`"readonly"` 不许赋值，`"writable"` 允许改，`"off"` 关掉这个名字。

```json
{ "globals": { "Promise": "off" } }
```

### env 打开一组预定义全局

`browser: true` 会带上浏览器里的那些名字，本仓库的文件没有写 `env`。

```json
{ "env": { "browser": true } }
```

### --max-warnings 0 连一条警告也失败

本仓库 `pnpm lint` 没加，配置里的 `options.maxWarnings` 和这个参数是同一件事。

```bash
pnpm oxlint --max-warnings 0
```

### --deny-warnings 同样让警告失败

它等价于配置里的 `options.denyWarnings: true`，只想先看警告、不让命令失败时，保持现在的脚本即可。

```json
{ "options": { "denyWarnings": true } }
```

### jsPlugins 是实验的

schema 写明 alpha，不保证跟版本兼容，可以指向本地文件，或给 npm 上的 ESLint 插件起一个别名，本仓库没写这个字段。

```json
{
  "jsPlugins": [{ "name": "import-js", "specifier": "eslint-plugin-import" }],
  "rules": { "import-js/no-unresolved": "warn" }
}
```

### 行内关掉一条用注释

`// oxlint-disable-next-line` 或 `// eslint-disable-next-line` 都可以；`--report-unused-disable-directives` 会把已经不会触发的这种注释报出来。

```js
// oxlint-disable-next-line no-console
console.log(user);
```

### 类型检查选项要求另一个包

`options.typeAware` 对应 `--type-aware`，`options.typeCheck` 对应 `--type-check`，都要安装 `oxlint-tsgolint`，本仓库没有这项依赖，配置里也没有 `options`。

```json
{ "options": { "typeAware": true } }
```

### --fix-suggestions 可能改行为

帮助写明它会套用建议，可能改变程序行为，各 app 的脚本用的是 `--fix`，resume 连 `--fix` 都没有。

```bash
pnpm exec oxlint --fix src
```

### 升级次版本后先看 changelog

新规则变红时，改代码或在 `rules` 里调整这一条的级别，保留 correctness 里你仍然想看的那些名字。

```bash
pnpm exec oxlint --version
```

## 看完你应该能

- 跑 `pnpm oxlint`，分清只有 warn 时退出码是 0，error 时不是 0
- 改掉一个未使用变量，或把参数改成 `_` 开头
- 读完各 app 那份配置，说清 `plugins: []` 会换掉默认的 typescript、unicorn、oxc
- 按实测记住：文件末尾没有换行时命令仍是 0；`foo, bar;` 是 `no-unused-expressions` 警告；`eqeqeq` 设成 error 后 `==` 以 1 退出
- 用 `pnpm format` 管排版，不在 Oxlint 里再开引号和分号
- 写 `ignorePatterns` 或 `overrides`，需要时加上 `--max-warnings 0`
- 知道 `jsPlugins` 是实验的，本仓库没有这个字段
