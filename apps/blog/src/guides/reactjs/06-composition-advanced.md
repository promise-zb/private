# 6. 组合进阶：Context、ref、Portal、Suspense

这一章是把组件拼成真正界面时用的几样工具。新 Context **≥16.3**。`useContext`、`useRef` **≥16.8**。Portal **≥16.0**。`memo`、`lazy`、`Suspense` **≥16.6**。旧 Context（`contextTypes` / `getChildContext`）在 **19 移除**，不要学。

## 入门

props 要穿过很多层，只为了把「当前用户」或「主题」送到叶子上时，用 Context。上面提供一份值，下面谁要用谁自己读。

```tsx
const UserContext = createContext('访客');

function App() {
  return (
    <UserContext.Provider value="Ada">
      <Avatar />
    </UserContext.Provider>
  );
}

function Avatar() {
  const name = useContext(UserContext);
  return <p>{name}</p>;
}
```

Avatar 显示 Ada。中间不必再写 `<Avatar name="Ada" />`。

可以先不管：Portal、`memo`、`Suspense`、`forwardRef`、Profiler。字符串 ref 在 19 已删除，看到 `ref="foo"` 换成 `useRef`。

## 初级

每天会碰到的是：Context 的值从 state 来、用 ref 聚焦、弹层挂到 `body`、偶尔用 `memo` 跳过一行。

```tsx
function App() {
  const [user, setUser] = useState({ name: 'Ada' });
  return (
    <UserContext.Provider value={user}>
      <Page />
    </UserContext.Provider>
  );
}
```

`user` 换成另一份对象时，读了 Context 的组件会重画。还是同一份引用时，不会因为 Provider 的父组件随便渲染就全部重来。

```tsx
function SearchBox() {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={ref} />
      <button type="button" onClick={() => ref.current?.focus()}>聚焦</button>
    </>
  );
}
```

点「聚焦」，光标进入输入框。改 `ref.current` 不会触发渲染。

```tsx
function Modal({ children }: { children: React.ReactNode }) {
  return createPortal(children, document.body);
}
```

弹层的 DOM 在 `body` 下，父级 `overflow: hidden` 裁不到它。React 树仍算 Modal 的父组件，Context 和事件冒泡按 React 树走。本仓库 Antd Modal 底层就是 Portal。

```tsx
const Row = memo(function Row({ name }: { name: string }) {
  return <li>{name}</li>;
});
```

父组件重渲染时，`name` 没变，这一行可以跳过。`memo`（**≥16.6**）默认浅比较 props。

最常见的错：写成 `<Provider value={{ user }}>`。每次渲染都是新对象，消费者每次都重画。把 `user` 自己当 value，或把对象放进 `useMemo`。

父组件写 `onClick={() => save(id)}` 时，每次都是新函数，`memo` 会失效。可以把回调放进 `useCallback`，或让子组件自己去订数据。

类组件订 Context：`static contextType = UserContext`（**≥16.6**，只能订一份），或用 `UserContext.Consumer`。新代码用 `useContext`。

## 中级

一页里经常是：先看有没有登录用户，再打开一个挂到 `body` 的编辑层。

```tsx
function Page() {
  const user = useContext(UserContext);
  const [open, setOpen] = useState(false);
  if (!user) return null;
  return (
    <>
      <p>{user.name}</p>
      <button type="button" onClick={() => setOpen(true)}>编辑</button>
      {open ? <Modal><Editor user={user} /></Modal> : null}
    </>
  );
}
```

有用户时能看见名字。点「编辑」后，编辑层出现在 `body` 下，里面拿得到同一份 `user`。

什么时候用 Context：主题、当前用户、语言。本仓库 `@packages/i18n` 就是 Provider。弹层、菜单、浮层用 Portal，避免被卡片裁切。

什么时候别用：高频变化的输入、大列表的每一格。那种数据留在局部 state，或拆成更小的 Context。一个巨大 Context 的 value 一变，所有消费者都渲染。更频繁的外部数据，库作者会用 `useSyncExternalStore`（**≥18**），见第 4 章。

`ref` 曾经不能当普通 prop 传进函数组件。**≥16.3** 用 `forwardRef` 包一层。**≥19** 多数业务可以直接声明 `ref` 参数，见第 8 章。库若要同时支持 18，仍会写 `forwardRef`。

回调 ref `ref={(node) => { ... }}` 一直能用，动态列表里偶尔见到。`createRef` 给 class。`flushSync` 后再读 `ref.current` 可以量到刚更新的 DOM，少用。

## 高级

路由级拆包，和「这块 DOM 不是 React 画的」，都是后面才需要的。现在页面还小的话，可以先不写。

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

先看见「加载中」。Editor 的代码到了，再换成编辑器。`lazy` 只支持默认导出。没有 fallback 的 Suspense 会往上找，最外层没有就到根。

**16.6** 的 Suspense 用来等代码。自己 `throw promise` 去等数据，在 18 的客户端能跑，但没有缓存容易死循环。**19** 的 `use(promise)` 在有缓存时才会好好 suspend。本仓库更常见的是路由懒加载。

第二件是图表、地图这类库。留一个空 div，在 effect 里创建，清理时销毁：

```tsx
useEffect(() => {
  const chart = new Chart(el.current!);
  return () => chart.dispose();
}, []);
```

图画在 React 不再改的那块 DOM 里。卸掉组件时实例被清掉。这是逃生舱，不是每天的写法。

`<Profiler id="Home" onRender={onRender}>`（**≥16.9**）用来看这一块提交花了多久。平时别包在业务 JSX 上。Error Boundary 仍是 class，写法在第 5 章。

## 看完你应该能

- 用 `createContext` 和 `useContext` 把当前用户传到深层组件
- 避免给 Provider 每次传一个新对象
- 用 `useRef` 聚焦输入框
- 用 `createPortal` 把弹层挂到 `document.body`
- 用 `lazy` + `Suspense` 给一块重界面显示「加载中」
