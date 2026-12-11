# 4. Hooks 详解

**版本：≥16.8.0（2019-02-06）稳定。** `react` 和 `react-dom` 都要 ≥16.8，否则运行时对不上。

Hooks 让函数组件拥有 state、订阅和 context。class 还在，新代码默认不写 class。

## 入门

Hook 就是 `use` 开头的函数。React 按调用顺序，把 state 存在组件上。所以有两条规则：

只在函数组件的顶层调用，或在自定义 Hook 的顶层调用。不要放进 `if`、循环、嵌套函数。条件调用会让下一次渲染和上一次对错位。

不要在普通函数里调用。名字以 `use` 开头的函数，才能里面再调 Hook。

```tsx
import { useState } from 'react';

function Counter() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN((v) => v + 1)}>{n}</button>;
}
```

点按钮，数字加 1。`n` 会留到下一次渲染。

可以先不管：`useMemo`、`useTransition`、`useEffectEvent`、`use`。先把 `useState` 写对。

本仓库用 Oxlint，能挡一部分 Hooks 规则。完整的 `rules-of-hooks` 和 `exhaustive-deps` 来自 `eslint-plugin-react-hooks`。

## 初级

每天真正会写的是 `useEffect`、`useRef`、`useContext`。依赖数组决定 effect 什么时候重跑。

```tsx
useEffect(() => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}, []);
```

挂上之后每秒调用 `tick`。组件卸掉时定时器被清掉。清理函数也会在下一次 effect 重跑之前执行。

```tsx
function Box() {
  const el = useRef<HTMLDivElement>(null);
  const clicks = useRef(0);
  return <div ref={el} onClick={() => { clicks.current += 1; }} />;
}
```

div 挂到 `el.current`。点击次数写在 `clicks.current` 上，界面不会因此重画。`useRef` 的初值只记一次。你传一个函数，它不会帮你调用。

```tsx
const ThemeContext = createContext<'light' | 'dark'>('light');

function Title() {
  const theme = useContext(ThemeContext);
  return <h1 data-theme={theme}>标题</h1>;
}
```

标题带上当前主题。没有 Provider 时，用的是 `'light'`。`createContext` 是 **≥16.3**，`useContext` 是 **≥16.8**。

依赖数组：

| 写法 | 什么时候跑 |
| --- | --- |
| 不写第二个参数 | 每次渲染之后。几乎总是错的 |
| `[]` | 挂载后一次，卸掉时清理 |
| `[a, b]` | `a` 或 `b` 变了才跑（`Object.is`） |

最常见的错：`useEffect` 不写依赖数组。组件每渲染一次就再请求一次，停不下来。要「只在挂载后请求」就写 `[]`。要「`id` 变了再请求」就写 `[id]`。

对象和函数每次渲染都是新引用。把它们放进依赖，effect 会每轮重跑。事件里才用到的值，不必塞进 effect。稳定函数用 `useCallback`，但没必要时别包。

`useEffect` 在画完之后跑，适合订阅、请求、改标题。`useLayoutEffect` 在浏览器绘制前同步跑，适合量高度、避免闪一下。服务端没有布局，SSR 会警告，那种情况改回 `useEffect`。

**开发 + Strict Mode（≥18）：** 挂载时 effect 会跑两次，用来检查你有没有清理。生产只跑一次。

用户一点击就要请求时，把 `fetch` 放在 `onClick` 里。不要为了点击再写一个 effect。

## 中级

同一段「state + 订阅 + 清理」出现两次以上，抽成自定义 Hook。它复用逻辑，不复用那块 JSX。

```tsx
function useOnline() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const go = () => setOn(true);
    const off = () => setOn(false);
    window.addEventListener('online', go);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', go);
      window.removeEventListener('offline', off);
    };
  }, []);
  return on;
}
```

断网时 `on` 变成 `false`，调用它的组件会重画。恢复在线再变回 `true`。

什么时候用：两处都要知道在不在线，或都要订同一个外部源。相关字段很多、分支也多时，换成 `useReducer`。`dispatch` 的引用是稳定的，适合传到深层，常常不必再包 `useCallback`。惰性初值是 `useReducer(reducer, arg, init)`，同样 **≥16.8**。

什么时候别用：只用一次的两三行 `useState`，留在组件里更好读。Hook 里也不要偷偷改 DOM 去「顺便」画界面。Provider 的 `value` 如果每次都是新对象，所有 `useContext` 的子组件都会重画。对象价值要稳定时再 `useMemo`。

多个独立字段用多个 `useState`。必须一起变的快照，用一个对象 state。

## 高级

下面这些等卡顿、连接、或读到 18/19 文档时再写。现在用不上也没关系。

输入要跟手、旁边有一块很重的列表时，用 **≥18.0** 的 `useTransition`。需要 `createRoot`，旧的 `ReactDOM.render` 拿不到完整能力。

```tsx
const [isPending, startTransition] = useTransition();

function onChange(e: React.ChangeEvent<HTMLInputElement>) {
  setQuery(e.target.value);
  startTransition(() => setListFilter(e.target.value));
}
```

输入框马上变。列表过滤可以被打断，所以打字不容易卡死。`isPending` 为真时可以显示「筛选中」。也有不在组件里调用的 `startTransition(fn)`。

效果相近的还有 `useDeferredValue(query)`：把滞后的值交给重子树。你要包的是某一次 setState，用 transition。你已经有紧急值，只想延迟传下去，用 deferred。

第二件是 **≥19.2（2025-10）** 的 `useEffectEvent`。effect 里有个回调要读最新的 props，但这个回调变化不应该重新订阅：

```tsx
const onConnected = useEffectEvent(() => {
  showToast(`已连接（主题 ${theme}）`);
});

useEffect(() => {
  const conn = connect(roomId);
  conn.on('open', () => onConnected());
  return () => conn.disconnect();
}, [roomId]);
```

`theme` 变了不会重新连接。`roomId` 变了会。不要把 `onConnected` 写进依赖。也不要拿它去关掉依赖检查。没有这种「连接一次、回调要最新」的代码，就先别用。

其余 Hook，记住名字和版本即可：

| Hook | 版本 | 你现在要不要写 |
| --- | --- | --- |
| `useMemo` / `useCallback` | ≥16.8 | 测过慢，或要稳住 `memo` 子组件的 props 时再写 |
| `useImperativeHandle` | ≥16.8 | 父组件通过 ref 只调 `focus()` 这类方法。19 起 ref 见第 8 章 |
| `useDebugValue` | ≥16.8 | 给 DevTools 看，业务很少写 |
| `useId` | ≥18 | 无障碍 id。不要当列表 `key`。19.2 前缀是 `_r_` |
| `useSyncExternalStore` | ≥18 | 状态库用来读到一致快照 |
| `useInsertionEffect` | ≥18 | CSS-in-JS 插样式，业务别写 |
| `use` / `useOptimistic` / `useActionState` / `useFormStatus` | ≥19 | 见第 8 章。`use` 可以写在 `if` 里 |

`useMemo` 缓存计算结果。`useCallback(fn, deps)` 缓存函数引用。没测量就全包上，往往看不出差别。React Compiler（2025-10）会自动做一部分，但要接构建插件，不是升级 React 就有。

和 class 的粗略对照，方便读老代码：

| Class | 函数组件里 |
| --- | --- |
| `constructor` 里的 `this.state` | `useState` 的初值 |
| `componentDidMount` | `useEffect(..., [])` |
| `componentDidUpdate` | `useEffect(..., [deps])`，挂载后也会跑 |
| `componentWillUnmount` | effect 的清理函数 |
| `PureComponent` | `memo` 加稳定 props |
| `componentDidCatch` | 没有 Hook，仍用 class，见第 5 章 |

`componentDidUpdate` 不会在第一次挂载时跑。`useEffect` 会。迁移时要多看一眼。

## 看完你应该能

- 在组件顶层调用 `useState`，不把它放进 `if`
- 写出带清理函数的 `useEffect`，并写对 `[]` 或 `[id]`
- 用 `useRef` 记住 DOM 或一个不触发渲染的数字
- 抽出一个像 `useOnline` 这样的自定义 Hook
- 说出 `useTransition` 是 18、`useEffectEvent` 是 19.2，现在可以先不写
