# 1. Oxlint 版本与边界

Oxlint 跟 Oxc 解析器一起发版。主版本还在 0.x / 1.x 快速迭代。本仓库根依赖锁定 `oxlint ^1.57.0`。规则集持续从 ESLint、typescript-eslint、React 往里搬。

它和 Oxfmt、Rolldown 用同一套解析器：检查、格式化、打包少解析几次。Vite+ 把它们收成一条 `vp check`。本仓库仍是用 pnpm 分别调用 `oxlint` 和 `oxfmt`。检查管对错，格式化管排版。

## 入门

### 规则由它自己实现

npm 上的 `eslint-plugin-xxx` 不会因为装上了就自动跑起来，Oxlint 只跑写进二进制和当前配置里的规则。

```bash
pnpm exec oxlint --version
```

### 名字尽量和 ESLint 相同

报错前缀常是 `eslint`，查文档时用括号里的名字，例如 `no-unused-vars`。

```text
eslint(no-unused-vars)
```

### 本仓库锁在 ^1.57.0

根 `package.json` 的 devDependencies 是 `oxlint: ^1.57.0`，blog 的 peerDependencies 也是这一档。

```json
"oxlint": "^1.57.0"
```

### 排版不在这一支工具里

引号、分号、行宽属于 Oxfmt，命令是 `pnpm format`。

```bash
pnpm format
```

### 小版本会加规则

锁着 `^1.57.0` 时，次版本升级仍可能让原来能过的代码出现新提示，升级说明要和 diff 一起看。

```bash
pnpm exec oxlint --version
```

## 初级

### 未使用变量是每天最常见的一条

输出写成 `eslint(no-unused-vars)`，只有这条警告时退出码是 0。

```js
const name = 'Ada';
```

### no-console 在各 app 里是 warn

本仓库点名设成警告，`console.log` 会打出来，命令不因此失败。

```js
console.log(user);
```

### 重新赋值 const 来自默认的 correctness

配置文件不必再写一遍 `no-const-assign`，实测它是警告，退出码是 0。

```js
const count = 1;
count = 2;
```

### correctness 是默认会带上的那一类

帮助里这一类的说明是「明显写错或没用的代码」，`no-debugger` 也在这一类里。

```js
debugger;
```

### 另外几类要显式打开才整组生效

suspicious、pedantic、perf、style、restriction、nursery 不会因为装了 oxlint 就全部按 error 打开。

```bash
pnpm exec oxlint --help
```

## 中级

### 什么时候仍然留着 ESLint

某个插件还没有 Ox 的实现、公司要自己的规则、或要完整的按类型信息检查时，ESLint 还在。

```js
context.report({ node, message: '不要提交 debugger' });
```

### 多数 React 仓库的日常对错可以交给它

hooks、未使用变量、`eqeqeq` 这类名字和 ESLint 相同；本仓库选它，是为了 monorepo 里 `pnpm lint` 的速度。

```bash
pnpm lint
```

### plugins 字段会覆盖默认插件集合

schema 写明：一旦设置 `plugins`，数组就应列出想用的全部内置插件。

```json
{ "plugins": ["react", "typescript"] }
```

### 本仓库写的是空数组

空数组替换掉默认的 typescript、unicorn、oxc 那一套；不依赖这些插件的 correctness 规则仍然会报。

```json
{ "plugins": [] }
```

### react 插件默认关着

要查 hooks，把 `"react"` 写进 `plugins`，它和 `eslint-plugin-react-hooks` 不是逐条等价，升级时看 changelog。

```json
{ "plugins": ["react"] }
```

### categories 空对象表示不在这里改整组

单条 `rules` 会盖过类别，本仓库 `categories` 是 `{}`，没有把 `style` 整组打开。

```json
{ "categories": {} }
```

### style 整组和格式化容易叠在一起

引号和分号只交给 Oxfmt，检查这边保持不整组打开 `style`。

```json
{ "categories": { "style": "off" } }
```

## 高级

### 1.x 的配置字段还在变

以当前版本的 schema 为准：`$schema` 指向 `./node_modules/oxlint/configuration_schema.json`。

```json
{ "$schema": "./node_modules/oxlint/configuration_schema.json" }
```

### jsPlugins 是实验的

schema 注明 JS 插件处于 alpha，不跟 semver 承诺兼容；本仓库没有这个字段。

```json
{
  "jsPlugins": ["./custom-plugin.js"],
  "rules": { "custom/rule-name": "warn" }
}
```

### 按类型信息检查要另装包

`--type-aware` 对应配置里的 `options.typeAware`，需要安装 `oxlint-tsgolint`；本仓库的 `.oxlintrc.json` 没有写这项。

```bash
pnpm exec oxlint --type-aware src
```

### --type-check 还会带上编译器诊断

帮助里把它标成实验的类型检查，同样依赖 `oxlint-tsgolint`，本仓库脚本没有这个参数。

```bash
pnpm exec oxlint --type-check src
```

### 深度类型规则仍可能弱于 typescript-eslint

type-checked 那一套 ESLint 会按 TS 工程跑一遍；本仓库日常用的是 Oxlint 这份不带类型选项的配置。

```bash
pnpm lint
```

### 警告要失败时再加阈值

`pnpm oxlint --max-warnings 0` 有警告也会以非 0 退出；现在的 `pnpm lint` 没加。

```bash
pnpm oxlint --max-warnings 0
```

### 规则写成 error 时不必再加这个参数

把 `eqeqeq` 设成 `error` 之后，出现 `==` 会让命令以 1 退出。

```js
if (count == 1) {
  start();
}
```

### JavaScript 配置文件也是实验的

帮助写明 `.json` 在各运行时都能用，JS/TS 配置要经 Node 且标成实验；本仓库各 app 用的是 `.oxlintrc.json`。

```bash
pnpm exec oxlint -c .oxlintrc.json src
```

## 看完你应该能

- 用 `pnpm exec oxlint --version` 对上本仓库的 `^1.57.0`
- 把 `eslint(no-unused-vars)` 当成 ESLint 同名规则来查
- 列出仍然留 ESLint 的情况：没有的插件、公司自己的规则、完整的类型检查
- 说明空的 `plugins` 会换掉默认插件，hooks 要显式写上 `react`
- 知道 `jsPlugins`、JS 配置文件、`--type-check` 是实验能力，本仓库没用
- 分清警告默认退出码 0，`eqeqeq: "error"` 碰上 `==` 时退出码是 1
