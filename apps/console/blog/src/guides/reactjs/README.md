# React

会一点 JavaScript、还没怎么写过 React 的话，按下面的顺序读。本仓库当前是 **React 19.2 + React Router 7 + Vite**。

调和器、Fiber、Lane、RSC 的源码在另一套笔记：[react-source](../react-source/README.md)。那套对照 [pomb.us](https://pomb.us/build-your-own-react/) 的迷你实现，以及 [卡颂《React技术揭秘》](https://react.iamkasong.com/) 的架构篇，接到 19.2。

用法以官方文档为准：[react.dev](https://react.dev)（跟 19.x）。旧大版归档在 `18.react.dev` 和 `16.react.dev`。

已经会 Hooks 的人，可以先看 [版本时间线](./01-version-timeline.md)，再跳到 [React 18](./07-react-18-concurrent.md) 和 [React 19](./08-react-19.md)。

| 顺序 | 文档 | 内容 | 建议版本基线 |
| --- | --- | --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) | 0.14 → 19.2 特性对照、废弃清单 | 全程查阅 |
| 2 | [核心思想与 JSX](./02-core-ideas.md) | 组件、JSX、props、渲染、key | 任意；Fiber 起于 **16.0** |
| 3 | [交互：状态、事件、列表、表单](./03-state-events-lists-forms.md) | 单向数据流、受控组件、状态提升 | 函数组件写法按 **16.8+** |
| 4 | [Hooks 详解](./04-hooks.md) | 规则、内置 Hook、依赖数组、常见坑 | **16.8** 起；18/19 新 Hook 单独标注 |
| 5 | [类组件与生命周期](./05-class-lifecycle.md) | 对照表、何时还会碰到 class | **0.14–16** 遗产；新项目可略读 |
| 6 | [组合进阶](./06-composition-advanced.md) | Context、ref、Portal、Error Boundary、Suspense | **16.0–16.6** |
| 7 | [React 18：并发渲染](./07-react-18-concurrent.md) | `createRoot`、自动批处理、Transition | **18.0** |
| 8 | [React 19](./08-react-19.md) | Actions、`use`、RSC、ref 作 prop、Activity | **19.0 / 19.2** |
| 9 | [生态与本仓库](./09-ecosystem.md) | Router、状态库、构建、和本 monorepo 的对应关系 | 实践 |

文中版本标记：

- **≥16.8**：这一版起就能用，后面的大版本也行
- **仅 16.x**：只在那一代有意义，或后来被换掉
- **已废弃 / 已移除**：文中会写明从哪一版开始弃用、哪一版删掉

下面四层是读完对应章节后要会的清单。每一层都要能写出来，再进下一层。

## 入门

这一层对应 [核心思想与 JSX](./02-core-ideas.md)。会写函数组件、JSX、props 和 `children`。

### 会写一个返回 JSX 的函数组件

组件名大写。参数上的字段来自标签属性。返回值是这一小块界面。

```tsx
function Hello({ name }: { name: string }) {
  return <p>你好，{name}</p>;
}

export function App() {
  return <Hello name="Ada" />;
}
```

### 会在 JSX 里写表达式

花括号里放变量和运算。属性用 `className`，不用 `class`。

```tsx
function Price({ cents }: { cents: number }) {
  return <p className="price">{(cents / 100).toFixed(2)}</p>;
}
```

### 会用 children 把内容塞进外壳

标签中间的节点进 `children`。外壳负责标题和边距。

```tsx
function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
```

### 会按条件返回不同界面

没登录就提前 `return`。两种互斥的样子用三元。数字 `0` 会画出来，空列表用三元。

```tsx
function Notice({ count }: { count: number }) {
  return count > 0 ? <p>{count} 条</p> : <p>没有通知</p>;
}
```

### 会说出数据往下、改动往上

子组件不改 props。它调用父组件传来的函数。单向数据流的细节在第 2 章和第 3 章。

```tsx
function Child({ onAdd }: { onAdd: () => void }) {
  return (
    <button type="button" onClick={onAdd}>
      加一
    </button>
  );
}
```

## 初级

这一层对应 [状态、事件、列表、表单](./03-state-events-lists-forms.md)，以及 [Hooks 详解](./04-hooks.md) 里的 `useState`、`useEffect`、`useRef`。

### 会用 useState 和更新函数

`useState` 从 **16.8** 就有。连点时用函数拿到上一次的值。不要 `push` 原数组。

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

### 会写受控输入

`value` 和 `onChange` 成对。框里的字就是 state。提交时先 `preventDefault`。

```tsx
function Search() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

### 会给列表稳定的 key

`key` 用每一项自己的 id。下标会让输入跟着格子走。`key` 写在 `map` 的那一层。

```tsx
function Names({ users }: { users: { id: string; name: string }[] }) {
  return (
    <ul>
      {users.map((u) => (
        <li key={u.id}>{u.name}</li>
      ))}
    </ul>
  );
}
```

### 会传函数而不是调用结果

`onClick={save}` 把函数交给点击。`onClick={save()}` 会在渲染时立刻执行。

```tsx
function Save({ onSave }: { onSave: () => void }) {
  return (
    <button type="button" onClick={onSave}>
      保存
    </button>
  );
}
```

### 会写带清理的 effect

依赖写 `[]` 或 `[id]`。返回的函数在重跑前和卸掉时执行。点击才发生的请求放在事件里。

```tsx
useEffect(() => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}, []);
```

### 会用 ref 记住节点或不触发渲染的数

`current` 改了，界面不重画。文件框和聚焦都走 ref。

```tsx
function Box() {
  const el = useRef<HTMLDivElement>(null);
  return <div ref={el} />;
}
```

## 中级

这一层对应 [Hooks 详解](./04-hooks.md) 后半和 [组合进阶](./06-composition-advanced.md)。路由进哪一页，看 [生态与本仓库](./09-ecosystem.md)。

### 会把共享 state 提升到最近的父组件

两个输入要同步时，state 放在父组件。渲染时算出派生值，不要再存一份。

```tsx
function Page() {
  const [temp, setTemp] = useState(20);
  return (
    <>
      <input value={temp} onChange={(e) => setTemp(Number(e.target.value))} />
      <p>{temp}</p>
    </>
  );
}
```

### 会用 Context 传当前用户或主题

`createContext` 加 `useContext`。value 用稳定引用。高频输入留在局部 state。语言在 `@packages/i18n`。

```tsx
function Title() {
  const theme = useContext(ThemeContext);
  return <h1 data-theme={theme}>标题</h1>;
}
```

### 会抽自定义 Hook

同一段订阅和清理出现两次，抽成 `use` 开头的函数。它复用逻辑，不复用 JSX。

```tsx
function useOnline() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const go = () => setOn(navigator.onLine);
    window.addEventListener('online', go);
    return () => window.removeEventListener('online', go);
  }, []);
  return on;
}
```

### 会用插槽和 children 拼页面

外壳收 `children` 或 `footer`。新代码不用高阶组件包一层，也不用 class 继承一个按钮。

```tsx
function Card({ children }: { children: React.ReactNode }) {
  return <section>{children}</section>;
}
```

### 会加一条本仓库风格的路由

`createBrowserRouter` 加 `RouterProvider`。参数用 `useParams`。子应用的 path 带上和 qiankun `activeRule` 一样的前缀。

```tsx
const router = createBrowserRouter([
  { path: '/blog/list', element: <ToolsPage /> },
]);
```

### 会分清受控组件和非受控组件

父组件拿着 `value` 就是受控。只有 `defaultValue` 就是非受控。不要两个一起写。

```tsx
function Field({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input value={value} onChange={(e) => onChange(e.target.value)} />;
}
```

## 高级

日常页面可以晚一点用这一层。读旧代码、做大列表、或碰到 19 的表单时要会。章节分别是 [类组件](./05-class-lifecycle.md)、[React 18](./07-react-18-concurrent.md)、[React 19](./08-react-19.md)。

### 会读 class 的三条生命周期

请求在 `componentDidMount`。`id` 变了在 `componentDidUpdate`。清理在 `componentWillUnmount`。新文件写函数组件。

```tsx
componentDidMount() {
  this.load(this.props.id);
}
```

### 会写一个错误边界

渲染抛错时换成备用界面。点击和定时器里的异常用 `try/catch`。函数组件没有官方的等价 Hook。

```tsx
static getDerivedStateFromError(err: Error) {
  return { err };
}
```

### 会用 createRoot，并知道自动批处理

19 只认这个入口。一次点击里多次 `setState` 通常一轮。定时器里也一样。本仓库的 `main.tsx` 已经接好。

```tsx
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('root')!).render(<App />);
```

### 会把慢的列表标成过渡更新

输入立刻 `setQuery`。筛选放进 `startTransition` 或 `useDeferredValue`。普通表单不必包。

```tsx
function onChange(next: string) {
  setQuery(next);
  startTransition(() => setFilter(next));
}
```

### 会把 ref 当 prop，并会写客户端 form action

19 的函数组件直接收 `ref`。原生表单可以用 `action`。不要写 `'use server'`。Antd 表单继续 `onSubmit`。本仓库没有 RSC。

```tsx
function Field({ ref, ...rest }: React.ComponentProps<'input'>) {
  return <input ref={ref} {...rest} />;
}
```

### 会查版本表，而不是把每个 API 都当成 19 才有

Hooks 是 **16.8（2019-02）**。`createRoot` 是 **18.0（2022-03）**。Actions 是 **19.0（2024-12）**。废弃名字去看第 1 章的表。

```tsx
import { useState } from 'react';

function Counter() {
  const [n, setN] = useState(0);
  return <p>{n}</p>;
}
```

## 看完你应该能

- 按上表从第 2 章读到第 4 章，写出带 props、state、列表和输入框的函数组件
- 说出 `useState` 从 16.8 就有，`createRoot` 从 18 开始，`ref` 当 prop 从 19 开始
- 把共享数据提升到父组件，把主题和当前用户放进 Context
- 在子应用里加一条 React Router 7 的路由，控件用 antd，接口用 `@packages/openapi`
- 打开老代码时，到第 5 章对生命周期，而不是在新文件里写 class
- 知道本仓库是 Vite SPA + qiankun，第 8 章的 RSC 不抄进业务代码
