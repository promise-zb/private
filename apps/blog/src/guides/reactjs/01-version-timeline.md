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

## 入门

你现在只要记住两格：**16.8（2019-02）Hooks**，**19.2（2025-10）本仓库**。新代码用函数组件。

```tsx
function Hello() {
  return <p>Hello</p>;
}
```

在 19.2 里这样写就能渲染一段文字。函数组件从 0.14（2015）就有，你不用先背那一年。

可以先不管：Fiber、15 的堆栈调和器、`UNSAFE_`、RSC、编译器。那些行先留在表里。

## 初级

每天对表，只做一件事：这个 API 从哪一版开始，我这套 19.2 能不能用。

```tsx
import { useState } from 'react';

function Counter() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN((v) => v + 1)}>{n}</button>;
}
```

点一下，数字加 1。`useState` 在「状态与副作用」表里是 **≥16.8**。19.2 直接用。

```tsx
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('root')!).render(<App />);
```

页面挂到 `#root`。入口表写着 `createRoot` 是 **≥18.0（2022-03）**。19 也用它。`ReactDOM.render` 在 19 已删除。

```tsx
function Field({ ref, ...rest }: { ref?: React.Ref<HTMLInputElement> }) {
  return <input ref={ref} {...rest} />;
}
```

父组件能拿到 input。`forwardRef` 那一行写着：16.3 起要包一层，**19 起 ref 可以当普通 prop**。

最常见的错：把 Hooks 当成 17 或 18 才有。16.8 就能用 state。没有的是 18 的并发渲染，不是 `useState`。

## 中级

写页面时，表用来挡老文章，不用来给每一行 `useState` 盖章。

```tsx
function SearchBox() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

输入框跟着打字变。`useState` 和受控 input 都是 16.8 就有的写法，在 19.2 里直接用。

什么时候翻表：片段里出现 `ReactDOM.render`、字符串 `ref="foo"`、`componentWillMount`、`getChildContext`，或者 `'use server'`。先对「废弃」表和「服务端」表，再决定能不能抄。

什么时候别翻：项目已经是 19.2，你写的是 `useState` / `useEffect` / 列表 `key`。补丁号也不改这些写法。

另外记三条，避免对错列：

1. **16.8 不等于必须升到 17。** 卡在 16.14 的 Hooks 项目能跑，只是没有并发渲染。
2. **18 的并发是可中断的渲染，不是多线程。** 仍在 JS 单线程里排优先级。细节在第 7 章。
3. **19 的 Server Components 不是 `useEffect` 里 fetch 的简写。** 服务端组件不能用 state 和 effect。本仓库是 Vite SPA + qiankun，**没有 RSC**。

## 高级

废弃表是给维护老代码用的。新页面先别背。

```tsx
import { createRoot } from 'react-dom/client';

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
```

这是 `ReactDOM.render` 的替代。18 弃用，19 移除。卸掉用 `root.unmount()`。

```tsx
const Theme = createContext('light');
```

这是 16.3 的新 Context。旧的 `getChildContext` 在 19 已移除，看到不要抄。`mixins` 那一行也一样：早就不该学，逻辑用 Hook 组合。

18.3（2024）没有新模型，主要是升 19 之前的弃用警告。例如函数组件上的 `defaultProps`，改成参数默认值 `function C({ n = 1 })`。

现在业务代码里碰不到这些旧 API 的话，废弃表放着就行。报错里出现被删的名字，再回来对「移除」那一列。

## 看完你应该能

- 在大版本表里指出 Hooks（16.8 / 2019-02）、并发（18.0 / 2022-03）、Actions（19.0 / 2024-12）
- 看到 `ReactDOM.render` 时换成 `createRoot`
- 分清「16.8 就有 Hooks」和「17 才不必为了 JSX 引入 React」
- 知道本仓库是 19.2，而且没有 RSC
- 在废弃表里查到字符串 ref、旧 Context、`UNSAFE_` 的替代
