# 1. Oxlint 版本与边界

Oxlint 跟 Oxc 解析器一起发版。主版本还在 0.x / 1.x 快速迭代。本仓库根依赖锁定 `oxlint ^1.57.0`。规则集持续从 ESLint、typescript-eslint、React 往里搬。

它和 Oxfmt、Rolldown 用同一套解析器：检查、格式化、打包少解析几次。Vite+ 把它们收成一条 `vp check`。本仓库仍是用 pnpm 分别调用 `oxlint` 和 `oxfmt`。

## 入门

它管对错，而且只实现自己写进二进制里的那些规则。规则名尽量与 ESLint 相同，报错前缀常是 `eslint`。

它不管排版。引号、分号、行宽属于 Oxfmt。规则由 Oxlint 自己实现，读的是 Oxc 的语法树。npm 上的 `eslint-plugin-xxx` 不会因此自动跑起来。

```bash
pnpm exec oxlint --version
```

打出来的版本对上 `^1.57.0` 这一档即可。小版本会继续加规则，所以锁版本的仓库要看升级说明。

## 初级

每天看到的规则名可以直接拿 ESLint 文档来查。

```js
const name = 'Ada';
```

`no-unused-vars`：声明了没有读取。Oxlint 的输出写成 `eslint(no-unused-vars)`。

```js
console.log(user);
```

`no-console`：留下了控制台输出。本仓库各 app 把它设成 warn。

```js
const name = 1;
name = 2;
```

`no-const-assign`：`const` 不能再赋值。这属于默认会带上的 correctness（明显写错）一类，不必先在配置里点名。

最常见的一条仍是未使用变量。输出里的 `eslint` 前缀只是命名空间，不表示本仓库还要再装一份 ESLint。

## 中级

什么时候继续用 ESLint，而不是只靠 Oxlint：

- 某个插件还没有 Ox 的实现，例如很偏的 import 图
- 公司自己的规则
- 要完整的 typed lint（按 TypeScript 类型信息检查）
- 某一种 `eslint --fix` 自动重构，Ox 还没有

多数 React 仓库把 hooks、未使用变量、`eqeqeq` 交给 Oxlint 就够。本仓库选它，是为了 monorepo 里 `pnpm lint` 的速度。

`plugins` 这个字段一旦出现，就替换默认插件列表，数组里要写上你真正想用的全部插件。本仓库各 app 写的是空数组，因此帮助文档里默认开启的 typescript、unicorn、oxc 不会按默认那套打开。核心 correctness 还在。要 hooks，把 `react` 写进 `plugins`。React 插件和 `eslint-plugin-react-hooks` 不是逐条等价，升级时看 changelog。

格式化不要开第二套。`categories` 里的 `style` 偏写法习惯，容易和 Oxfmt 抢引号、分号。本仓库 `categories` 是空对象，没有把 `style` 整组打开。保存时只跑 Oxfmt。

```json
{
  "plugins": ["react", "typescript"],
  "rules": {
    "eqeqeq": "error"
  }
}
```

这是「要补插件」时的写法，不是本仓库现在的文件。现在的文件见配置那一篇：`plugins` 为 `[]`。

## 高级

1.x 的配置字段还在变。实验能力可以知道名字，不必现在用。

`jsPlugins` 能试着加载 ESLint 插件，文档标成 alpha，不跟版本号承诺兼容。本仓库没有用。公司规则在它稳定之前仍留在 ESLint。你现在用不上也没关系。

按类型信息检查要另装 `oxlint-tsgolint`，并打开类型相关选项。本仓库的 `.oxlintrc.json` 没有写这项。深度类型规则仍可能弱于 `typescript-eslint` 的 type-checked 套件。

升级 `oxlint` 的次版本可能新增规则，原来能过的代码变红。先看 diff，再决定改代码还是改配置。CI 要连警告一起失败时再加参数，现在的 `pnpm lint` 没加：

```bash
pnpm oxlint --max-warnings 0
```

有警告也会以非 0 退出。规则本身写成 `error` 时，即使不加这个参数，error 也会让检查失败。

## 看完你应该能

- 用 `pnpm exec oxlint --version` 对上本仓库的 `^1.57.0`
- 把 `eslint(no-unused-vars)` 当成 ESLint 同名规则来查，而不是再装一套 ESLint
- 列出仍然要留 ESLint 的情况：没有的插件、公司规则、完整 typed lint
- 知道空的 `plugins` 会换掉默认插件，hooks 要显式写上 `react`
- 把 `--max-warnings 0` 和 `jsPlugins` 留到需要时再用
