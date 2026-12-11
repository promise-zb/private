# 7. React 18：并发渲染

**版本：≥18.0.0（2022-03-29）。** 本仓库已经是 19。18 的入口和「更新可以让一让」仍然是基础。

JS 还是单线程。并发的意思是：React 可以暂停、甚至丢掉一次没画完的渲染，先处理点击和输入，再回来画重的结果。

紧急更新要马上看见，例如输入框里的字。过渡更新用 `startTransition` 包起来，可以被打断。

## 入门

18 起，应用从 `createRoot` 挂上去。不换入口，`useTransition` 和自动批处理都不完整。19 已经删掉 `ReactDOM.render`。

```tsx
import { createRoot } from 'react-dom/client';

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
```

`#root` 里出现 App。卸掉调用 `root.unmount()`。

可以先不管：`useTransition`、`useDeferredValue`、流式 SSR、`flushSync`。普通页面用第 3 章的 `useState` 就够。

开发时 Strict Mode 会让 effect 多跑一轮，用来查没写清理。不要假设「挂载逻辑只会跑一次」。生产环境不会故意跑两遍。

## 初级

每天先记住批处理：同一轮里多次 setState，通常只渲染一次。18 把这件事扩大到了异步代码。

```tsx
function onClick() {
  setA((x) => x + 1);
  setB((x) => x + 1);
}
```

点一次，A 和 B 一起变，只画一轮。17 只在 React 的事件函数里合并。**18** 在 `setTimeout`、Promise、原生 `addEventListener` 里也合并。

```tsx
setTimeout(() => {
  setA((x) => x + 1);
  setB((x) => x + 1);
}, 0);
```

定时器到了也只画一轮。旧代码如果靠「`setA` 之后下一行 DOM 已经变了」来量高度，18 以后会量不到中间那一帧。

```tsx
function onChange(e: React.ChangeEvent<HTMLInputElement>) {
  const next = e.target.value;
  setQuery(next);
  startTransition(() => setFilter(next));
}
```

输入框马上变成 `next`。列表用的 `filter` 可以慢一点，打字不会被大列表堵住。`startTransition` 也可以在组件外调用。

```tsx
function Search({ query }: { query: string }) {
  const deferred = useDeferredValue(query);
  return <HugeList query={deferred} />;
}
```

框里用最新的 `query`。列表先用上一次的 `deferred`，空闲再跟上。

最常见的错：升级之后仍以为 `setA` 的下一行，DOM 已经变了。18 把更多路径并成一次渲染，中间那一帧不一定存在。真的要读到中间 DOM，才用 `flushSync`。平时别用。

旧代码若还写着 `ReactDOM.render(<App />, el)`，在 19 会直接失败。SSR 用 `hydrateRoot`，不要用 `ReactDOM.hydrate`。

## 中级

搜索页就是「紧急的输入」加「可以慢的列表」。分不清两种 API 时，用延迟值更直观。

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

打字立刻出现在输入框里。列表还在用旧关键字时，上面显示「筛选中」。

什么时候用：大列表、大树，而且输入必须跟手。你清楚「这一次 setState 可以慢」，用 `startTransition`。你已经有一份紧急 state，只想把滞后的值传给子树，用 `useDeferredValue`。

什么时候别用：普通表单、几十个节点。什么都不要包。并发也画不完一万行 DOM，那种要分页、虚拟列表，或第 6 章的 `memo`。

选择可以记成：

| 手段 | 场景 |
| --- | --- |
| 什么都不包 | 普通表单、少量 DOM |
| `startTransition` | 你知道这次 setState 可以慢一点 |
| `useDeferredValue` | 已有紧急 state，派生一份延迟值 |
| `memo` / 少画 DOM | 行数多到并发也忙不过来 |

## 高级

服务端把 HTML 吐出来再在浏览器接上事件，才用 `hydrateRoot`。本仓库是 Vite SPA，没有流式 SSR。这条现在用不上也没关系。

```tsx
import { hydrateRoot } from 'react-dom/client';

hydrateRoot(document.getElementById('root')!, <App />);
```

浏览器沿用已有的 HTML，并绑上点击。不要在纯客户端入口里换这个。

**≥18** 的 `renderToPipeableStream` 能把 HTML 一块块推出去，Suspense 的 fallback 先到浏览器。本仓库没有这条链路。自己在客户端 `throw promise` 等数据，缺少缓存时容易反复挂起。等数据的正式写法，更多在框架和 19 的 `use` 里，见第 8 章。

无障碍要一对稳定 id 时，用 `useId`。不要拿它当列表 `key`。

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

点 label 能聚焦到旁边的输入框。服务端和浏览器生成的 id 一致，不会对不上。**19.2** 起默认前缀是 `_r_`，方便拿去当 CSS 的 `view-transition-name`。普通表单还没碰到无障碍 id 时，可以先不写。

`useSyncExternalStore` 给 Redux 这类外部存储用，避免并发渲染读到撕开的两半状态。`useInsertionEffect` 给 CSS-in-JS 在 DOM 变更前插样式。这两个业务页面通常都不写。

**18.3（2024）** 没有新模型，主要是升 19 之前的弃用警告，例如函数组件上的 `defaultProps`。看到警告，去对 [版本时间线](./01-version-timeline.md) 的移除表。

## 看完你应该能

- 用 `createRoot` 挂上应用，并知道 19 不能再用 `ReactDOM.render`
- 在一次点击里连续 setState，预期只渲染一轮
- 用 `useDeferredValue` 让输入框先更新、大列表后跟上
- 说出普通表单不必包 `startTransition`
- 知道本仓库没有 `hydrateRoot` 和流式 SSR，可以先不写
