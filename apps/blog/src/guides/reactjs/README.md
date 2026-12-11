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

## 入门

这一步只要会三件事：函数组件、JSX、`props`。去读 [核心思想与 JSX](./02-core-ideas.md)。

组件是一个函数。参数是别人传进来的数据。返回值描述这一小块界面。

```tsx
function Hello({ name }: { name: string }) {
  return <p>你好，{name}</p>;
}

export function App() {
  return <Hello name="Ada" />;
}
```

页面上会画出「你好，Ada」。

可以先不管：Hooks 的依赖数组、类组件、并发渲染、服务端组件。时间线里的 0.14 和 Fiber 年份先别背，用到再查 [版本时间线](./01-version-timeline.md)。

## 初级

每天写页面，再加四样：`useState`、事件、列表 `key`、受控输入框。去读 [交互：状态、事件、列表、表单](./03-state-events-lists-forms.md)。`useEffect` 和 `useRef` 去读 [Hooks 详解](./04-hooks.md) 的前半。

```tsx
import { useState } from 'react';

function Counter() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN((v) => v + 1)}>{n}</button>;
}
```

点按钮，数字加 1，字会跟着变。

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

每个用户占一行。`key` 用稳定的 `id`。

```tsx
function Search() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

打一个字，输入框里就是这个字。值存在 `q` 里。

最常见的错：写成 `onClick={save()}`。括号会马上调用函数。要传函数本身：`onClick={save}`。

可以先不管：`useMemo`、`useTransition`、类组件生命周期。

## 中级

拼真正的页面时，共享数据放到最近的共同父组件。主题或当前用户用 Context。同一段订阅用自定义 Hook 抽走。去读 [Hooks 详解](./04-hooks.md) 后半，以及 [组合进阶](./06-composition-advanced.md)。一条路由怎么挂，看 [生态与本仓库](./09-ecosystem.md)。

```tsx
function Page() {
  const [temp, setTemp] = useState(20);
  return (
    <>
      <Celsius value={temp} onChange={setTemp} />
      <Fahrenheit value={temp} onChange={setTemp} />
    </>
  );
}
```

两边显示同一份温度。一边改，另一边跟着变。

什么时候用：两个组件要看同一份数据，或同一段「订阅 / 取消」要在多页复用。

什么时候别用：只有一个按钮的开关，留在那个组件里。也别为了「以后可能很大」先上 Redux。本仓库业务页多数是局部 state。

## 高级

这些等碰到再查。现在写普通页面可以不学完。

类组件和 Error Boundary 去读 [类组件与生命周期](./05-class-lifecycle.md)。入口 `createRoot`、自动批处理、Transition 去读 [React 18：并发渲染](./07-react-18-concurrent.md)。`ref` 当普通 prop、表单 Action、`use`、RSC、`Activity` 去读 [React 19](./08-react-19.md)。

```tsx
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('root')!).render(<App />);
```

应用挂到 `#root`。19 只认这个入口。本仓库的 Vite 模板已经接好，业务页通常不用自己写。

```tsx
function Field({ ref, ...rest }: React.ComponentProps<'input'>) {
  return <input ref={ref} {...rest} />;
}
```

父组件写 `<Field ref={elRef} />`，能拿到里面的 input。这是 19 的写法。

类组件、`UNSAFE_*`、字符串 ref、旧 Context 先别学。维护老代码时再翻第 5 章，以及第 1 章的废弃表。

## 看完你应该能

- 按上表从第 2 章读到第 4 章，写出带 props、state、列表和输入框的函数组件
- 说出 `useState` 从 16.8 就有，`createRoot` 从 18 开始
- 知道主题和当前用户去第 6 章看 Context
- 知道本仓库是 Vite SPA，第 8 章的 RSC 先不抄进业务代码
- 打开老代码时，知道去第 5 章对生命周期，而不是在新文件里写 class
