# 1. React 版本时间线与特性对照

React 的大版本，不是每年换一个新框架。今天每天用的很多 API，是在 **16.x 的小版本**里加上的。Hooks 是 16.8，不是 17。

下面的表留着查。先看版本号、年份和「一句话」。写到某个 API，再对那一行。补丁号（如 19.2.7）一般是安全和回归修复，不引入新写法。本仓库在用 **19.2**。

### 大版本一览

| 版本 | 稳定发布时间 | 一句话 |
| --- | --- | --- |
| 0.14 | 2015 | `react` 与 `react-dom` 拆包；函数组件出现 |
| 15 | 2016-04 | 主要是堆栈调和器上的改进，API 变化不大 |
| **16.0** | 2017-09 | **Fiber** 重写；Fragments、Error Boundary、Portal、自定义 DOM 属性 |
| 16.3 | 2018-03 | 新 Context、`createRef`、`forwardRef`、新生命周期 |
| 16.6 | 2018-10 | `memo`、`lazy`、`Suspense`（代码分割）、`contextType` |
| **16.8** | 2019-02 | **Hooks 稳定** |
| 16.9 | 2019-08 | `UNSAFE_` 前缀；`<Profiler>` |
| **17.0** | 2020-10 | 「无新特性」大版本；事件委托改挂到根节点；为渐进升级铺路 |
| 17 + 新 JSX 运行时 | 2020-10 配套 | 不必 `import React from 'react'` 才能写 JSX |
| **18.0** | 2022-03 | **并发渲染**、`createRoot`、自动批处理、若干新 Hook |
| 18.3 | 2024 | 为升 19 打的弃用警告 |
| **19.0** | 2024-12 | Actions、`use`、RSC 稳定、ref 作 prop、文档 metadata |
| 19.1 | 2025-03 | 稳定补强 |
| **19.2** | 2025-10 | `Activity`、`useEffectEvent`、Performance Tracks；本仓库在用 |

### 组件模型

| 知识点 | 版本 | 说明 |
| --- | --- | --- |
| 函数组件（无 state） | **≥0.14** | 当时叫 stateless function |
| 类组件 `React.Component` | **≥0.13 / 0.14** | ES6 class；15/16 仍是主流写法 |
| 类组件 `PureComponent` | **≥15.3** | 浅比较 props/state |
| Hooks 函数组件可以有状态 | **≥16.8** | 今日默认写法 |
| `memo` | **≥16.6** | 函数组件浅比较，对标 PureComponent |

### JSX 与渲染入口

| 知识点 | 版本 | 说明 |
| --- | --- | --- |
| JSX | 一开始 | 需 Babel/TS 编译 |
| `React.createElement` | 一开始 | JSX 的编译目标（经典运行时） |
| 新 JSX 运行时 `jsx()` | **≥17** | `jsx: react-jsx`；不必为了 JSX 引入 `React` |
| `ReactDOM.render` | 经典 | **18 弃用，19 移除** |
| `createRoot` / `root.render` | **≥18.0** | 并发特性的入口 |
| `hydrate` | SSR 经典 | **18 起改用 `hydrateRoot`** |

### 状态与副作用

| 知识点 | 版本 |
| --- | --- |
| `this.state` / `setState`（class） | 早期 |
| `useState` `useEffect` `useContext` `useRef` `useReducer` `useMemo` `useCallback` `useLayoutEffect` `useImperativeHandle` `useDebugValue` | **≥16.8** |
| `useId` `useTransition` `useDeferredValue` `useSyncExternalStore` `useInsertionEffect` | **≥18.0** |
| `use` `useOptimistic` `useActionState` `useFormStatus` | **≥19.0** |
| `useEffectEvent` | **≥19.2** |

### 数据流与组合

| 知识点 | 版本 |
| --- | --- |
| props / children / 单向数据流 | 一开始 |
| 旧 Context（`getChildContext`） | 早期；**19 移除** |
| 新 Context（`createContext`） | **≥16.3** |
| `contextType`（class 订阅单个 context） | **≥16.6** |
| `createRef` | **≥16.3**（取代字符串 ref、callback ref 仍可用） |
| `forwardRef` | **≥16.3**；**19 起多数场景不必再用**（ref 是普通 prop） |
| Portal | **≥16.0** |
| Fragments `<>` | **16.0** 长语法；**16.2** 短语法 |
| Error Boundary | **≥16.0**（只有 class；函数组件至今无官方等价物，常用包模拟） |

### 并发、懒加载、服务端

| 知识点 | 版本 |
| --- | --- |
| Fiber 架构 | **16.0** |
| `React.lazy` + `Suspense` 切代码 | **≥16.6** |
| `Suspense` 等数据（非官方框架里能力有限） | **18** 部分；**19** 与 RSC/`use` 更完整 |
| Concurrent rendering / `startTransition` | **≥18.0** |
| Automatic batching 在异步里也批 | **≥18.0** |
| React Server Components | 18 实验；**19.0 稳定**（通常靠 Next 等框架，不单用 CRA） |
| Form Actions / `<form action={fn}>` | **≥19.0** |
| `<Activity>` | **≥19.2** |
| React Compiler 1.0 | **2025-10**（编译器，不是 React 运行时大版本） |

### 明确废弃 / 移除（读老代码时用）

| API | 废弃 | 移除 | 替代 |
| --- | --- | --- | --- |
| `ReactDOM.render` / `unmountComponentAtNode` | 18 | **19** | `createRoot` / `root.unmount` |
| 字符串 ref `ref="foo"` | 很早 | **19** | `useRef` / `createRef` |
| 旧 Context API | 16.3 起不推荐 | **19** | `createContext` |
| `componentWillMount` 等未加 `UNSAFE_` 的名 | **16.9** 弃用 | 后续逐步 | `componentDidMount` 或 Hooks |
| `UNSAFE_componentWillMount` 等 | 16.9 起带前缀 | 仍能见到 | 迁到新生命周期或函数组件 |
| `defaultProps` 在函数组件上 | 19 更强调参数默认值 | 函数组件上弱化 | `function C({ n = 1 })` |
| `PropTypes` 内置 | 15.5 拆到 `prop-types` | — | TypeScript |
| `mixins` | 早期 | 实质死亡 | HOC / Hooks / 组合 |
| `findDOMNode` | 不推荐已久 | 尽量不用 | ref |
| `react-test-renderer` 若干旧 API | 随 19 | 看 changelog | `@testing-library/react` |

表上面的版本号和年份按发布来。下面按大版本说，写页面时会用到哪一格。

## 入门

日常新代码落在两格：**16.8（2019-02）的 Hooks**，以及本仓库的 **19.2（2025-10）**。函数组件从 **0.14（2015）** 就有，那时还没有 state。

### 0.14 会用到没有 state 的函数组件

界面只跟 props 走。要自己记住数据，得等到 16.8 的 Hooks，或当时的类组件。

```tsx
function Hello({ name }: { name: string }) {
  return <p>你好，{name}</p>;
}
```

### 16.8 会用到 state 和 effect

`useState`、`useEffect`、`useRef`、`useContext` 都在「状态与副作用」那一表的 **≥16.8** 行。19.2 直接用，不必先升到 17 才有 state。

```tsx
import { useState } from 'react';

function Counter() {
  const [n, setN] = useState(0);
  return (
    <button type="button" onClick={() => setN((v) => v + 1)}>
      {n}
    </button>
  );
}
```

### 19.2 会用到已经接好的入口

本仓库 `apps/console/*` 的依赖是 `react@^19.2`。业务页写函数组件。入口是 18 就有的 `createRoot`，模板已经接上。

```tsx
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('root')!).render(<App />);
```

## 初级

写到一个 API，就对表里的版本，确认 19.2 能不能用。下面是每天会碰到的几格。

### 16.0 会用到 Fragment、Portal 和错误边界

**2017-09** 的 Fiber 换了渲染架构。同一版带来 Fragment、Portal、Error Boundary。错误边界至今仍是 class，见第 5 章。

```tsx
function Pair() {
  return (
    <>
      <span>左</span>
      <span>右</span>
    </>
  );
}
```

### 16.3 会用到新 Context 和 ref

**2018-03** 的 `createContext`、`createRef`、`forwardRef`。19 起多数函数组件不必再包 `forwardRef`，ref 当普通 prop。旧 Context 在 19 移除。

```tsx
const Theme = createContext('light');

function App() {
  return (
    <Theme value="dark">
      <p>面板</p>
    </Theme>
  );
}
```

### 16.6 会用到 memo、lazy 和 Suspense

**2018-10**。`memo` 浅比较函数组件。`lazy` 加 `Suspense` 用来等一块代码。等数据的完整写法要到后面的 `use`。

```tsx
const Editor = lazy(() => import('./Editor'));

function Page() {
  return (
    <Suspense fallback={<p>加载中</p>}>
      <Editor />
    </Suspense>
  );
}
```

### 17 会用到新的 JSX 运行时和根上的事件

**2020-10**。`"jsx": "react-jsx"` 之后，不必为了写 JSX 引入 `React`。事件委托挂在根容器上。本仓库 `packages/ts-config` 用的就是这个 JSX 设置。Hooks 不是 17 才有。

```tsx
function Hello() {
  return <p>你好</p>;
}
```

### 受控输入不单独占一格版本

`value` 加 `onChange` 在 16.8 的函数组件里就能写。19.2 同样这么写。表里不用为它再找一行。

```tsx
function Search() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

## 中级

表用来挡住过时文章。项目已经是 19.2 时，`useState`、`useEffect`、列表 `key` 不必逐行盖章。

### 18.0 会用到可打断的渲染和自动批处理

**2022-03**。并发是同一条 JS 线程上的优先级，不是多线程。`createRoot`、`startTransition`、`useDeferredValue` 从这里开始。定时器里的多次 `setState` 也会并成一轮。细节在第 7 章。

```tsx
function onChange(next: string) {
  setQuery(next);
  startTransition(() => setFilter(next));
}
```

### 18 还会用到 useId 和外部 store 的订阅

`useId`、`useSyncExternalStore`、`useInsertionEffect` 在 **≥18.0** 那一行。`useId` 给无障碍配对。后两个多半是库在用。

```tsx
function Field({ label }: { label: string }) {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input id={id} />
    </>
  );
}
```

### 19.0 会用到 Actions、use 和文档头

**2024-12**。`<form action>`、`useActionState`、`useOptimistic`、`use`、ref 作 prop、组件里的 `<title>`。服务端组件在这一版稳定，通常靠带 RSC 的框架。

```tsx
function Field({ ref, ...rest }: React.ComponentProps<'input'>) {
  return <input ref={ref} {...rest} />;
}
```

### 19 的服务端组件不是 effect 里 fetch 的简写

服务端组件不能 `useState`，也不能 `useEffect`。本仓库是 Vite SPA + qiankun，**没有 RSC**。浏览器里的请求仍用 effect 或 `@packages/openapi`。

```tsx
function Search() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

### 卡在 16 的项目仍然可以有 Hooks

16.8 不等于必须升到 17。停在 16 的 Hooks 项目能跑，只是没有 18 的并发渲染，也没有 19 的 Actions。

```tsx
function Counter() {
  const [n, setN] = useState(0);
  return <p>{n}</p>;
}
```

## 高级

日常页面可以晚一点用。废弃表给维护老代码。新页面先写函数组件。报错里出现被删的名字，再回来对「移除」那一列。

### ReactDOM.render 换成 createRoot

18 弃用，**19** 移除。卸掉用 `root.unmount()`。SSR 的 `hydrate` 换成 `hydrateRoot`。本仓库没有流式 SSR。

```tsx
import { createRoot } from 'react-dom/client';

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
```

### 字符串 ref 和旧 Context 换成现在的 API

`ref="foo"` 在 19 删除，改 `useRef`。`getChildContext` 在 19 删除，改 `createContext`。`mixins` 早就不该学，逻辑用 Hook 组合。

```tsx
function Field() {
  const ref = useRef<HTMLInputElement>(null);
  return <input ref={ref} />;
}
```

### UNSAFE_ 生命周期只在老类里见

**16.9** 给 `componentWillMount` 等加了 `UNSAFE_` 前缀。新文件写 `componentDidMount`，或改成第 4 章的 effect。类的整章在第 5 章。

```tsx
componentDidMount() {
  this.load(this.props.id);
}
```

### 18.3 的警告是在为 19 清路

**18.3（2024）** 没有新模型。函数组件上的 `defaultProps` 改成参数默认值。看到警告就对废弃表。

```tsx
function Avatar({ size = 40 }: { size?: number }) {
  return <span>{size}</span>;
}
```

### 19.1 和 19.2 在 19.0 的模型上补

**19.1（2025-03）** 是稳定补强，没有另一套页面写法。**19.2（2025-10）** 加上 `Activity`、`useEffectEvent` 和性能面板里的轨道。编译器 1.0 也在 2025-10，但是构建插件，不是换了 React 就自动开启。本仓库没有默认打开编译器。

```tsx
function Hello({ name }: { name: string }) {
  return <p>{name}</p>;
}
```

### 对错列时先看这三句

Hooks 从 16.8 就有。17 才不必为了 JSX 引入 React。18 的并发仍在单线程里排优先级。19 的 RSC 在本仓库用不上。

```tsx
import { useState } from 'react';

function Counter() {
  const [n, setN] = useState(0);
  return <p>{n}</p>;
}
```

## 看完你应该能

- 在大版本表里指出 Hooks（16.8 / 2019-02）、并发（18.0 / 2022-03）、Actions（19.0 / 2024-12）、本仓库（19.2 / 2025-10）
- 看到 `ReactDOM.render` 时换成 `createRoot`，看到字符串 ref 时换成 `useRef`
- 分清「16.8 就有 Hooks」和「17 才不必为了 JSX 引入 React」
- 按大版本说出每天会用的入口：函数组件、Context、`createRoot`、表单 Action
- 知道本仓库没有 RSC，废弃表里的 `UNSAFE_` 和旧 Context 留给老代码
