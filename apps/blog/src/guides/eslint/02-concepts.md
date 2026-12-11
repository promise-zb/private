# 2. 规则、插件、Flat Config

ESLint 在运行前读语法树，把会出问题的写法报出来。分号、引号、换行、一行多长，交给 Prettier 或本仓库的 Oxfmt。两边分工用 `eslint-config-prettier`：它关掉 ESLint 里的格式规则，避免同一处被改两次。

## 入门

它管对错。变量写了没人读、`==` 做了意料之外的类型转换、React hooks 漏了依赖、源码里留着 `debugger`，都归它。

它不管排版。单引号还是双引号、句末有没有分号、对象最后一项的逗号、`printWidth`，由格式化工具统一改。

```bash
npx eslint src
```

有 error 时进程以非 0 退出，终端按文件打出规则名和行号。

## 初级

每条规则三档：`off` 不查，`warn` 只提示，`error` 让命令失败。

```js
const name = 'Ada';
```

`no-unused-vars`：`name` 声明之后没有任何读取。

```js
if (count == 1) {
  start();
}
```

`eqeqeq`：`==` 会把字符串 `"1"` 也放进这个分支，比较应写成 `===`。

```js
console.log(user);
```

`no-console` 常设成 warn：程序能跑，但这条日志会留在要提交的源码里。

```js
useEffect(() => {
  document.title = name;
}, []);
```

`react-hooks/exhaustive-deps`：effect 读了 `name`，依赖数组却是空的，`name` 更新后标题不会变。

最常见的一条是未使用变量。参数按接口必须接收、函数里又确实不用时，把名字写成 `_event`，并给规则加上选项：

```js
rules: {
  'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
}
```

方括号第一项是级别，第二项是这条规则自己的选项。`^_` 表示参数名以下划线开头就放过。

改完再跑一次 `npx eslint src`。同一条消失，说明这一处过了。`npx eslint src --fix` 只改规则标明能安全改的地方，例如有的 `==` 可以换成 `===`。它不会按行宽把整份文件重排，那是格式化器的事。

## 中级

ESLint 9 默认读项目根的 `eslint.config.js`，导出一个数组。写在后面的项覆盖前面的项。子目录里不会再悄悄合并另一份 `.eslintrc`，那是 8 的行为，难查是谁把规则打开的。9 默认不读 `.eslintrc.*`，除非装了兼容包。

项目用这一份。最后一项来自 `eslint-config-prettier`，必须靠后，否则前面的推荐集又会把格式规则打开：

```js
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';

export default [
  js.configs.recommended,
  { ignores: ['dist/**'] },
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    rules: {
      eqeqeq: 'error',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  prettier,
];
```

`js.configs.recommended` 来自 `@eslint/js`，是官方那组基础规则。`files` 让后面的 `rules` 只作用在脚本上。`ignores` 跳过构建目录。

TypeScript 再配 `typescript-eslint` v8。它自带解析器和推荐规则，和 ESLint 9 对齐。用法是把 `tseslint.configs.recommended` 展开进上面的数组。要抓显式 `any`，再把 `@typescript-eslint/no-explicit-any` 设成 `error`。按类型信息做的检查（typed lint）会跑一遍 TS 工程，比 Oxlint 慢。本仓库日常不靠它。

8 的文档把推荐集写成 `extends: ['eslint:recommended', 'plugin:react/recommended']`，解析器写成 `parser: '@typescript-eslint/parser'`。9 改成在数组里声明插件，再放进推荐规则。老文件可以留着读，新配置按数组写。

这些插件按需要加，核心规则本身在 ESLint 仓库里：

| 插件 | 用途 |
| --- | --- |
| `eslint-plugin-react` | JSX 实践 |
| `eslint-plugin-react-hooks` | hooks 规则，几乎必开 |
| `eslint-plugin-import` | import 顺序/循环（Oxlint 覆盖不全时还要它） |
| `eslint-plugin-jsx-a11y` | 无障碍 |
| `eslint-plugin-vue` | Vue SFC |

`eslint-plugin-react-hooks` 跟着 React 版本走。React 19.2 要新到认识 `useEffectEvent` 的那一版。

什么时候用这份配置：项目要查 hooks、未使用变量、`==`，保存时另有一个格式化器改排版。

什么时候不要两套一起开：

- 缩进、引号、分号只留 Prettier，或只留本仓库的 Oxfmt。ESLint 里对应的格式规则保持关闭。
- 编辑器保存时只跑一个格式化器。Prettier 和 Oxfmt 不要各改一遍。
- 本仓库根脚本 `pnpm lint` 是 `turbo run lint --filter=./apps/*`，各 app 跑的是 Oxlint。根上没有 `eslint.config.js`。同一批 `no-unused-vars` 不必再装一套 ESLint 查第二遍。规则名两边相通，看到报错可以去 app 的 `.oxlintrc.json` 里对名字。

## 高级

自定义规则给公司规范用。内置的 `no-debugger` 已经会抓 `debugger`。下面这段只说明形状：碰到某类语法树节点就 `report`。

```js
export default {
  meta: { type: 'problem' },
  create(context) {
    return {
      DebuggerStatement(node) {
        context.report({ node, message: '不要提交 debugger' });
      },
    };
  },
};
```

Oxlint 跑不了任意一份稳定的 `eslint-plugin-xxx`。某条规则只有 ESLint 插件里有，或公司要自己的规则，才值得把 ESLint 留在仓库里。你现在写业务，用不上也没关系。

生成代码和手写代码分开。OpenAPI 的 `gen/` 适合忽略：

```js
export default [{ ignores: ['dist/**', '**/gen/**'] }];
```

Flat Config 的忽略写在这个数组里。8 才习惯另找 `.eslintignore`。

CI 连警告也要失败时：

```bash
npx eslint . --max-warnings 0
```

只要还有 warn，退出码就不是 0。流水线适合只检查、不改文件。本地可以另跑 `npx eslint src --fix`。本仓库没有名为 eslint 的脚本，应用检查失败看的是 `pnpm lint`。

typed lint 同样可以以后再开。它能把类型上的问题报得更准，代价是慢。当前用 Oxlint 的仓库，不必为了这一项先把 ESLint 配完整。

## 看完你应该能

- 跑 `npx eslint src`，分清 error 会让命令失败、warn 不一定
- 改掉未使用变量，或给 `_` 开头的参数加上 `argsIgnorePattern`
- 写出一份 15 行以内、末尾带 `eslint-config-prettier` 的 `eslint.config.js`
- 说明本仓库日常是 `pnpm lint`（Oxlint），格式不交给 ESLint
- 决定自定义规则和 `--max-warnings 0` 先不写
