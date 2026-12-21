# 8. React 19 与 19.2

**19.0 稳定：2024-12。19.2：2025-10-01。** 本仓库 `apps/console/*` 依赖 `react@^19.2`。

19 接在 18 的并发上面，把表单提交、乐观更新、资源加载收进核心。服务端组件在带 RSC 的框架里才完整。本仓库是 Vite SPA + qiankun，只用浏览器里的那一部分。

下面写的都是已经稳定的 API。实验 API 不要当成页面必须使用的写法。React Compiler 是构建插件，本仓库没有默认打开。

## 入门

### ref 是函数组件的普通 prop

为了转给内部的 input，多数情况不必再包 `forwardRef`。`forwardRef` 还能用，主要给还要兼容 18 的库。类型用 `@types/react` 19。

```tsx
function Input({ ref, ...rest }: React.ComponentProps<'input'>) {
  return <input ref={ref} {...rest} />;
}

function Page() {
  const elRef = useRef<HTMLInputElement>(null);
  return <Input ref={elRef} />;
}
```

### Context 可以直接当 Provider

**≥19** 写成 `<Theme value="dark">`。`<Theme.Provider>` 仍然能用。旧的 `getChildContext` 不要写。

```tsx
const Theme = createContext('light');

function App() {
  return (
    <Theme value="dark">
      <Panel />
    </Theme>
  );
}
```

### 文档的 title 和 meta 可以写在组件里

React 会把 `title`、`meta`、`link` 提升到 `document.head`。本仓库的 SEO 更多走 `@packages/seo` 的 `applyDocumentSeo`，解决的是同一件事。

```tsx
function Head({ title }: { title: string }) {
  return (
    <>
      <title>{title}</title>
      <meta name="description" content="工具列表" />
    </>
  );
}
```

### 客户端表单可以把异步函数交给 action

提交后，React 知道这个函数还在跑。带 `name` 的字段会进 `FormData`。这是 **≥19.0** 的 Form Actions。不要加 `'use server'`。

```tsx
function SaveForm() {
  return (
    <form
      action={async (formData) => {
        await api.save(String(formData.get('name')));
      }}
    >
      <input name="name" />
      <button type="submit">保存</button>
    </form>
  );
}
```

### useFormStatus 读所在表单的提交状态

这个 Hook 来自 `react-dom`。调用它的组件必须渲染在那个 `<form>` 里面。表单自己那一层读不到 `pending`。

```tsx
import { useFormStatus } from 'react-dom';

function SaveButton() {
  const { pending } = useFormStatus();
  return <button type="submit">{pending ? '保存中' : '保存'}</button>;
}
```

### 本仓库的 Antd 表单继续用 onSubmit

Antd `Form` 的 `onFinish` / `onSubmit` 已经在用。不必为了新 API 改掉。原生 `<form>` 才考虑 `action`。

```tsx
function Save() {
  const [name, setName] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        console.log(name);
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} />
      <button type="submit">保存</button>
    </form>
  );
}
```

## 初级

### useActionState 同时给你结果、提交函数和 pending

实验期叫过 `useFormState`。函数的参数是上一次的 state 和 `FormData`。返回值变成下一次显示的 state。

```tsx
function Editor() {
  const [error, submit, pending] = useActionState(
    async (_prev: string | null, formData: FormData) => {
      return save(String(formData.get('name')));
    },
    null,
  );
  return (
    <form action={submit}>
      <input name="name" />
      <button type="submit" disabled={pending}>
        保存
      </button>
      {error ? <p>{error}</p> : null}
    </form>
  );
}
```

### 成功之后，未受控字段会被重置

Action 顺利结束时，React 清掉没写 `value` 的输入。受控输入仍由你的 state 决定。

```tsx
function SaveForm() {
  return (
    <form action={async () => save()}>
      <input name="name" defaultValue="" />
      <button type="submit">保存</button>
    </form>
  );
}
```

### use 可以读 Context

**≥19**。它可以写在 `if` 后面。别的 Hook 仍然要在顶层调用。

```tsx
function Title({ fancy }: { fancy: boolean }) {
  if (!fancy) return <p>普通</p>;
  const theme = use(Theme);
  return <p>{theme}</p>;
}
```

### use 也可以读一个稳定的 Promise

Promise 还没完成时，组件挂起，上面要有 `Suspense`。把同一次请求的 Promise 传进来。不要在渲染函数里每次 `fetch()` 出一个新的。

```tsx
function UserName({ userPromise }: { userPromise: Promise<{ name: string }> }) {
  const user = use(userPromise);
  return <p>{user.name}</p>;
}
```

### 页面外面用 Suspense 接住挂起

fallback 先显示。Promise 完成后再画 `UserName`。客户端列表页更常见的仍是 `useEffect` 或 `@packages/openapi`。

```tsx
function Page({ userPromise }: { userPromise: Promise<{ name: string }> }) {
  return (
    <Suspense fallback={<p>加载中</p>}>
      <UserName userPromise={userPromise} />
    </Suspense>
  );
}
```

### 函数组件的默认值写在参数上

**19** 弱化了函数组件上的 `defaultProps`。缺省用参数默认值。

```tsx
function Avatar({ size = 40 }: { size?: number }) {
  return <span style={{ width: size }} />;
}
```

### 从 18 升到 19，这些名字会直接失败

`ReactDOM.render`、字符串 ref、旧 Context 在 19 移除。`propTypes` 改用 TypeScript。入口用 `createRoot`。

```tsx
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('root')!).render(<App />);
```

## 中级

### useOptimistic 先画预计的结果

第一个参数是当前 state。第二个参数用「当前列表」和「这次要加的值」算出乐观列表。失败时画面回到原来的 state。

```tsx
function Todos({ todos }: { todos: string[] }) {
  const [optimistic, addOptimistic] = useOptimistic(
    todos,
    (current, text: string) => [...current, text],
  );
  return <p>{optimistic.length}</p>;
}
```

### 乐观更新要放进 transition

在 `startTransition` 里调用 `addOptimistic`，并开始真正的保存。保存抛错时，React 丢掉乐观值。

```tsx
function onAdd(text: string) {
  startTransition(async () => {
    addOptimistic(text);
    await save(text);
  });
}
```

### Action 会把这次提交当成一次更新

异步函数进行时，按钮可以用 `pending` 禁用。不要再并行维护一个容易对不上的 `loading` state，除非你还要覆盖 Antd 已经管好的按钮。

```tsx
function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}>
      保存
    </button>
  );
}
```

### 纯客户端的 action 不要写 use server

`'use server'` 表示函数在服务端跑。本仓库是 Vite + qiankun 的浏览器应用，没有这套运行时。不要在 `apps/console/main` 里加那一行。

```tsx
function SaveForm() {
  return (
    <form action={async (formData) => save(String(formData.get('name')))}>
      <input name="name" />
      <button type="submit">保存</button>
    </form>
  );
}
```

### 服务端组件不能当 useEffect 的简写

**18 实验，19.0 稳定。** 服务端组件在服务器上跑完，把结果发到浏览器。它不能 `useState`、`useEffect`，也不能碰浏览器 API。要交互的那一块才是客户端组件。

```tsx
function StaticPrice({ cents }: { cents: number }) {
  return <p>{(cents / 100).toFixed(2)}</p>;
}
```

### 本仓库没有 RSC

浏览器里的 Vite + qiankun 不跑服务端组件。不要把 `'use client'` 抄进 `apps/console/*`。请求继续用 `@packages/openapi` 或第 3 章的 effect。

```tsx
function Tools() {
  const [name, setName] = useState('');
  return <input value={name} onChange={(e) => setName(e.target.value)} />;
}
```

### 回调 ref 可以返回清理函数

**≥19**。节点卸下时，React 调用你返回的函数。日常聚焦用 `useRef` 即可。

```tsx
function Field() {
  return (
    <input
      ref={(node) => {
        if (!node) return;
        node.focus();
        return () => node.blur();
      }}
    />
  );
}
```

### 19.1 没有另一套页面写法

**19.1（2025-03）** 是稳定补强。每天的组件仍然是函数、props 和 Hooks。

```tsx
function Hello({ name }: { name: string }) {
  return <p>{name}</p>;
}
```

## 高级

日常页面可以晚一点用。这些是 19.2 已经稳定的能力，普通表单可以先用上面的 `onSubmit` 或 `action`。

### Activity 在隐藏时留下 state，并停掉 effect

**≥19.2**。`hidden` 时界面不显示，DOM 和 state 还在，effect 会清理。`visible` 时再显示，effect 重新挂上。条件卸载会丢掉输入。一直挂着又会让定时器在后台跑。

```tsx
import { Activity } from 'react';

function Tabs({ tab }: { tab: string }) {
  return (
    <Activity mode={tab === 'a' ? 'visible' : 'hidden'}>
      <PanelA />
    </Activity>
  );
}
```

### useEffectEvent 读最新的 props，却不重新订阅

**≥19.2**。`theme` 变了不重新连接。`roomId` 变了会。不要把 `onConnected` 写进依赖，也不要拿它去关掉依赖检查。

```tsx
function Room({ roomId, theme }: { roomId: string; theme: string }) {
  const onConnected = useEffectEvent(() => {
    console.log(theme);
  });
  useEffect(() => {
    const conn = connect(roomId);
    conn.on('open', () => onConnected());
    return () => conn.disconnect();
  }, [roomId]);
  return <p>{roomId}</p>;
}
```

### 预加载字体和样式是给框架用的

`preload`、`prefetchDNS`、`preinit` 来自 `react-dom`。单页先让浏览器和打包结果自己加载。业务组件不必手写。

```tsx
import { prefetchDNS } from 'react-dom';

function prepare() {
  prefetchDNS('https://example.com');
}
```

### useId 的前缀在 19.2 变成 _r_

同一对 label 和 input 仍用 `useId`。这个前缀方便拿去当 `view-transition-name`。不要拿它当列表 `key`。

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

### React Compiler 不会因为升到 19.2 就自动打开

编译器 1.0 在 **2025-10**，和 19.2 同一时期，但是构建插件。它帮你少写一部分 `useMemo` / `useCallback`。本仓库还没有把它当成默认必开项。

```tsx
function Price({ cents }: { cents: number }) {
  const yuan = (cents / 100).toFixed(2);
  return <p>{yuan}</p>;
}
```

### 资源提示和文档元数据可以一起出现在组件里

样式表、脚本的提升留给框架。页面标题用组件里的 `title`，或本仓库的 `applyDocumentSeo`。两套不要互相覆盖同一条标题。

```tsx
function Page() {
  return (
    <>
      <title>工具</title>
      <h1>工具</h1>
    </>
  );
}
```

### 写页面时的顺序

函数组件和 16.8 的 Hooks 先写。入口用已经接好的 `createRoot`。需要把 ref 交给输入框时，把它当 prop。大表格再加第 7 章的 transition。原生表单需要 pending 时再用 `useActionState`。

```tsx
function Field({ ref, ...rest }: React.ComponentProps<'input'>) {
  return <input ref={ref} {...rest} />;
}
```

### 19.2 的性能轨道在开发工具里看

Performance Tracks 用来在浏览器性能面板里看 React 的提交。它不改变组件怎么写。预渲染的 resume API 留给框架，业务页不调用。

```tsx
function App() {
  return <h1>工具</h1>;
}
```

## 看完你应该能

- 在函数组件参数里接收 `ref`，并转到内部 input
- 用 `<Theme value="dark">` 提供 Context
- 写一个不带 `'use server'` 的客户端 `<form action>`，并用 `useFormStatus` 或 `useActionState` 显示提交中
- 用 `useOptimistic` 先画一条新数据，失败再回到原 state
- 用 `use` 读 Context 或一个传进来的 Promise，并配上 `Suspense`
- 说出 Antd 表单继续 `onSubmit`，本仓库没有 RSC，`Activity` 是 19.2 的隐藏保留
