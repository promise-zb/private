# 7. React 18：并发渲染

**版本：≥18.0.0（2022-03-29）。** 本仓库已经是 19。18 的入口、自动批处理，以及「更新可以让一让」，仍然是基础。

JS 还是单线程。并发的意思是：React 可以暂停、丢掉一次没画完的渲染，先处理点击和输入，再回来画重的结果。

紧急更新要马上看见，例如输入框里的字。过渡更新用 `startTransition` 包起来，可以被打断。

## 入门

### 应用从 createRoot 挂上去

**≥18** 用 `createRoot`。不换入口，`useTransition` 和自动批处理都不完整。**19** 已经删掉 `ReactDOM.render`。卸掉调用 `root.unmount()`。

```tsx
import { createRoot } from 'react-dom/client';

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
```

### 同一次事件里的多次 setState 只画一轮

点一次，A 和 B 一起变。17 只在 React 的事件函数里合并。

```tsx
function onClick(setA: (fn: (v: number) => number) => void, setB: (fn: (v: number) => number) => void) {
  setA((x) => x + 1);
  setB((x) => x + 1);
}
```

### 18 起，定时器和 Promise 里也会合并

`setTimeout`、Promise、原生 `addEventListener` 里连续 `setState`，也是一轮。旧代码若靠「下一行 DOM 已经变了」来量高度，会量不到中间那一帧。

```tsx
function later(setA: (fn: (v: number) => number) => void, setB: (fn: (v: number) => number) => void) {
  setTimeout(() => {
    setA((x) => x + 1);
    setB((x) => x + 1);
  }, 0);
}
```

### 紧急更新和过渡更新分开

输入框马上写成 `next`。列表用的筛选可以慢一点，打字不会被大列表堵住。

```tsx
function onChange(e: React.ChangeEvent<HTMLInputElement>) {
  const next = e.target.value;
  setQuery(next);
  startTransition(() => setFilter(next));
}
```

### startTransition 可以写在组件外面

它不需要组件实例。包进去的 `setState` 是过渡更新。组件里要显示「还在算」，用 `useTransition`。

```tsx
import { startTransition } from 'react';

function applyFilter(next: string, setFilter: (value: string) => void) {
  startTransition(() => setFilter(next));
}
```

## 初级

### useTransition 给出 isPending

`isPending` 为真时，过渡更新还没画完。输入用的另一次 `setState` 不放进 transition，所以框仍然跟手。

```tsx
function Search() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [isPending, startTransition] = useTransition();
  return (
    <>
      <input
        value={query}
        onChange={(e) => {
          const next = e.target.value;
          setQuery(next);
          startTransition(() => setFilter(next));
        }}
      />
      {isPending ? <p>筛选中</p> : <p>{filter}</p>}
    </>
  );
}
```

### useDeferredValue 滞后一份已经有的值

框用最新的 `query`。列表先用上一次的 `deferred`，空闲再跟上。你不用自己包那一次 `setState`。

```tsx
function Search({ query }: { query: string }) {
  const deferred = useDeferredValue(query);
  return <HugeList query={deferred} />;
}
```

### 两者不相等时，就是还在跟上

`query !== deferred` 可以当「筛选中」。等滞后值追上，提示消失。

```tsx
function SearchPage() {
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const pending = query !== deferred;
  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      {pending ? <p>筛选中</p> : null}
      <HugeList query={deferred} />
    </>
  );
}
```

### 你清楚哪一次 setState 可以慢，用 transition

筛选、切 Tab 之后的大树，放进 `startTransition`。输入本身留在外面。

```tsx
function onPick(id: string) {
  startTransition(() => setTab(id));
}
```

### 你已经有紧急 state，只想延迟传下去，用 deferred

父组件已经 `setQuery`。子树只接收 `useDeferredValue` 的结果。

```tsx
function Panel({ query }: { query: string }) {
  const deferred = useDeferredValue(query);
  return <HugeList query={deferred} />;
}
```

### Suspense 先显示 fallback，再换成真正的子树

`lazy` 的代码还在加载时，最近的边界显示「加载中」。**16.6** 就能等代码。18 把它接进了并发渲染。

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

### 开发时 Strict Mode 会双调用渲染和 effect

**18** 起，开发环境会把组件函数再跑一遍，用来看渲染是不是纯的。effect 会执行、清理、再执行。生产不会故意这样。

```tsx
function Room({ id }: { id: string }) {
  useEffect(() => {
    const conn = connect(id);
    return () => conn.disconnect();
  }, [id]);
  return <p>{id}</p>;
}
```

### 渲染函数有副作用时，双调用会暴露它

往组件外的变量 `push`，开发时可能推进去两次。渲染只应该算出界面。

```tsx
function Item({ name }: { name: string }) {
  return <li>{name}</li>;
}
```

## 中级

### 普通表单不要包 transition

几十个节点、一次点击改两三个 state，批处理已经并成一轮。什么都包上，看不出差别。

```tsx
function Save() {
  const [name, setName] = useState('');
  return <input value={name} onChange={(e) => setName(e.target.value)} />;
}
```

### 一万行 DOM 不会因为并发就变轻

并发能让输入先画。行数本身还在。那种列表要分页、虚拟列表，或第 6 章的 `memo`。

```tsx
function Page({ rows }: { rows: { id: string; name: string }[] }) {
  const deferred = useDeferredValue(rows);
  return (
    <ul>
      {deferred.map((row) => (
        <li key={row.id}>{row.name}</li>
      ))}
    </ul>
  );
}
```

### 过渡更新可以被新的输入丢掉

用户继续打字时，上一轮还没画完的筛选可以作废。最后留在屏幕上的是最新一次。

```tsx
function onChange(value: string) {
  setQuery(value);
  startTransition(() => setFilter(value));
}
```

### useDeferredValue 的初值可以单独给

**≥18** 的后面版本允许第二参数当第一次的值。不传时，第一次就是当前的 `query`。

```tsx
function Search({ query }: { query: string }) {
  const deferred = useDeferredValue(query, '');
  return <HugeList query={deferred} />;
}
```

### 流式 SSR 是把 HTML 分成多段推出去

服务器先推外壳和 `Suspense` 的 fallback，数据好了再推后面的 HTML。这是 React 的 `renderToPipeableStream`，不是某个服务器框架的页面写法。本仓库是 Vite SPA，没有这条链路。

```tsx
import { renderToPipeableStream } from 'react-dom/server';

renderToPipeableStream(<App />, {
  onShellReady() {
    console.log('外壳可以先发出去');
  },
});
```

### 浏览器接上已有 HTML 时用 hydrateRoot

节点已经在页面上，React 给它们补事件，而不是再 `createRoot` 画一遍。纯客户端入口不要换这个。**18** 起用 `hydrateRoot`，不要用 `ReactDOM.hydrate`。

```tsx
import { hydrateRoot } from 'react-dom/client';

hydrateRoot(document.getElementById('root')!, <App />);
```

### 客户端自己抛 Promise 等数据，缺少缓存会反复挂起

18 可以在渲染时挂起。每次渲染都创建新 Promise，边界会一直停在 fallback。等数据的稳定写法在第 8 章的 `use`。

```tsx
function Page() {
  return (
    <Suspense fallback={<p>加载中</p>}>
      <Profile />
    </Suspense>
  );
}
```

### useId 让服务端和浏览器对上同一个 id

无障碍要一对稳定 id 时用它。不要拿它当列表 `key`。**19.2** 起默认前缀是 `_r_`。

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

## 高级

日常页面可以晚一点用。下面是出口和给库用的 Hook。业务表单保持普通 `setState`。

### 非要在下一行读到新 DOM，才用 flushSync

它立刻画出这次更新，并打断并发。量高度的旧代码才会碰到。平时让自动批处理合并。

```tsx
import { flushSync } from 'react-dom';

function commit(setN: (value: number) => void) {
  flushSync(() => setN(1));
  console.log(document.getElementById('n')?.textContent);
}
```

### useSyncExternalStore 避免读到撕开的两半

外部 store 在并发渲染里可能被读两次。这个 Hook 保证一次渲染看到同一份快照。Redux 这类库在用。业务页面通常直接 `useState`。**≥18**。

```tsx
function Online() {
  const on = useSyncExternalStore(
    (cb) => {
      window.addEventListener('online', cb);
      return () => window.removeEventListener('online', cb);
    },
    () => navigator.onLine,
  );
  return <p>{on ? '在线' : '离线'}</p>;
}
```

### useInsertionEffect 在 DOM 变更前插入样式

CSS-in-JS 库用它，避免用户看见没样式的一帧。本仓库没有这种库，页面写 scss 和 antd。业务组件不要调用它。

```tsx
function Styled() {
  useInsertionEffect(() => {
    document.querySelector('#css')?.append('p{color:inherit}');
  }, []);
  return <p>正文</p>;
}
```

### 18.3 没有新的页面模型

**18.3（2024）** 主要是升 19 之前的弃用警告，例如函数组件上的 `defaultProps`。看到警告，去对 [版本时间线](./01-version-timeline.md) 的移除表。

```tsx
function Avatar({ size = 40 }: { size?: number }) {
  return <span>{size}</span>;
}
```

### 选择可以按这四档记

普通表单什么都不包。你知道这次 `setState` 可以慢，用 `startTransition`。已有紧急 state，用 `useDeferredValue`。行数多到并发也忙不过来，就少画 DOM。

```tsx
function onSearch(next: string) {
  setQuery(next);
  startTransition(() => setFilter(next));
}
```

### 本仓库的入口已经是 createRoot

子应用在 `main.tsx` 里 `createRoot`，qiankun 卸载时 `root.unmount()`。业务页不用再写一遍，也不要换回 `ReactDOM.render`。

```tsx
const root = createRoot(document.getElementById('root')!);
root.render(<App />);
```

### Strict Mode 包在入口，不包在每一个按钮上

本仓库登录等入口的 `render` 里有 `StrictMode`。开发时 effect 走两遍是预期。生产构建不会故意双调用。

```tsx
root.render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

### 并发没有改单向数据流

过渡更新只是优先级低。数据仍然是 props 往下、回调往上。不要在渲染里改 DOM 来「抢先画完」。

```tsx
function Child({ query }: { query: string }) {
  return <p>{query}</p>;
}
```

## 看完你应该能

- 用 `createRoot` 挂上应用，并知道 19 不能再用 `ReactDOM.render`
- 在事件、定时器和 Promise 里连续 `setState`，预期只渲染一轮
- 用 `useTransition` 或 `useDeferredValue` 让输入先更新、大列表后跟上
- 说出普通表单不必包 `startTransition`
- 用一句话说明流式 SSR 是分段推出 HTML，本仓库的 Vite SPA 不走这条链路
- 知道开发时 Strict Mode 会双调用渲染和 effect，生产不会
