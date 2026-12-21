# 4. Hooks 详解

**版本：≥16.8.0（2019-02-06）稳定。** `react` 和 `react-dom` 都要 ≥16.8，否则运行时对不上。18 和 19 的 Hook 在各节标明。

Hooks 让函数组件拥有 state、订阅和 context。class 还在，新代码默认不写 class。本仓库用 Oxlint，能挡一部分 Hooks 规则。完整的 `rules-of-hooks` 和 `exhaustive-deps` 来自 `eslint-plugin-react-hooks`。

## 入门

### 只在顶层调用

Hook 按调用顺序把 state 存在这个组件上。放进 `if`、循环或嵌套函数，下一次渲染会对错位。

```tsx
function Panel({ show }: { show: boolean }) {
  const [n, setN] = useState(0);
  if (!show) return null;
  return (
    <button type="button" onClick={() => setN((v) => v + 1)}>
      {n}
    </button>
  );
}
```

### 只在组件或自定义 Hook 里调用

普通函数里不要调用 Hook。名字以 `use` 开头的函数，里面才能再调 Hook。

```tsx
function useCount(start: number) {
  return useState(start);
}

function Counter() {
  const [n, setN] = useCount(0);
  return <button type="button" onClick={() => setN((v) => v + 1)}>{n}</button>;
}
```

### useState 保存会触发渲染的值

改 state 用更新函数。初值函数只在挂载时跑一次。

```tsx
function Counter() {
  const [n, setN] = useState(0);
  return (
    <button type="button" onClick={() => setN((v) => v + 1)}>
      {n}
    </button>
  );
}
```

### 闭包会抓住渲染当时的值

effect 或定时器里直接读 `n`，拿到的是创建那个函数时的 `n`。要最新值，用更新函数，或把 `n` 写进依赖。

```tsx
function Ticker() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setN((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return <p>{n}</p>;
}
```

### 空依赖不等于永远看得见最新的 n

`[]` 里的函数只创建一次。里面写 `setN(n + 1)` 时，`n` 一直是 0。

```tsx
function Ticker() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setN(n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return <p>{n}</p>;
}
```

## 初级

### useEffect 在画完之后跑

用它做订阅、请求、改标题。用户一点击就要请求时，把 `fetch` 放在 `onClick` 里。

```tsx
function Title({ text }: { text: string }) {
  useEffect(() => {
    document.title = text;
  }, [text]);
  return <h1>{text}</h1>;
}
```

### 依赖数组决定什么时候重跑

不写第二个参数，每次渲染之后都跑。`[]` 是挂载后一次。`[id]` 是 `id` 变了才跑，比较用 `Object.is`。

```tsx
function User({ id }: { id: string }) {
  const [name, setName] = useState('');
  useEffect(() => {
    let cancelled = false;
    fetchUser(id).then((u) => {
      if (!cancelled) setName(u.name);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);
  return <p>{name}</p>;
}
```

### 清理函数在重跑前和卸掉时执行

返回的函数用来退订、停表、取消请求。下一次 effect 开始前会先清理。

```tsx
function Clock() {
  useEffect(() => {
    const id = setInterval(() => console.log('tick'), 1000);
    return () => clearInterval(id);
  }, []);
  return <p>时钟</p>;
}
```

### 对象和函数每次渲染常常是新的

把它们放进依赖，effect 会每轮重跑。事件里才用到的值，不必塞进 effect。

```tsx
function Search({ onPick }: { onPick: (id: string) => void }) {
  return (
    <button type="button" onClick={() => onPick('1')}>
      选择
    </button>
  );
}
```

### useRef 记住一块不触发渲染的值

`current` 改了，界面不会因此重画。初值只记一次。你传入函数，React 不会帮你调用。

```tsx
function Box() {
  const el = useRef<HTMLDivElement>(null);
  const clicks = useRef(0);
  return (
    <div
      ref={el}
      onClick={() => {
        clicks.current += 1;
      }}
    />
  );
}
```

### useContext 读最近的 Provider

没有 Provider 时，用的是 `createContext` 的默认值。`createContext` 是 **≥16.3**，`useContext` 是 **≥16.8**。

```tsx
const ThemeContext = createContext<'light' | 'dark'>('light');

function Title() {
  const theme = useContext(ThemeContext);
  return <h1 data-theme={theme}>标题</h1>;
}
```

### 开发时 Strict Mode 会让 effect 走两遍

**≥18** 的开发模式会执行 effect、清理、再执行，用来看你有没有清理。生产只走一次。

```tsx
function Room({ id }: { id: string }) {
  useEffect(() => {
    const conn = connect(id);
    return () => conn.disconnect();
  }, [id]);
  return <p>{id}</p>;
}
```

### useLayoutEffect 在浏览器绘制前跑

量高度、改滚动，放在这里，用户不容易看见闪一下。服务端没有布局，SSR 会警告，那种情况改回 `useEffect`。

```tsx
function Box() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const height = ref.current?.offsetHeight ?? 0;
    console.log(height);
  }, []);
  return <div ref={ref}>正文</div>;
}
```

## 中级

### 同一段逻辑出现两次，抽成自定义 Hook

它复用 state 和订阅，不复用那块 JSX。只用一次的两三行，留在组件里更好读。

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

### useReducer 把下一步收成动作

分支多、字段要一起变时，用 reducer。`dispatch` 的引用是稳定的。惰性初值写成 `useReducer(reducer, arg, init)`。

```tsx
function reducer(n: number, action: 'inc' | 'dec') {
  return action === 'inc' ? n + 1 : n - 1;
}

function Counter() {
  const [n, dispatch] = useReducer(reducer, 0);
  return (
    <button type="button" onClick={() => dispatch('inc')}>
      {n}
    </button>
  );
}
```

### 多个字段用多个 useState

彼此无关的输入分开存。必须一起变的快照，用一个对象，或交给 `useReducer`。

```tsx
function Form() {
  const [name, setName] = useState('');
  const [city, setCity] = useState('杭州');
  return (
    <>
      <input value={name} onChange={(e) => setName(e.target.value)} />
      <input value={city} onChange={(e) => setCity(e.target.value)} />
    </>
  );
}
```

### useMemo 记住一次计算的结果

依赖没变时，复用上次的值。没测过慢，就直接在渲染里算。

```tsx
function List({ rows }: { rows: { id: string; name: string }[] }) {
  const names = useMemo(() => rows.map((row) => row.name).join(','), [rows]);
  return <p>{names}</p>;
}
```

### useCallback 记住一次函数

子组件用 `memo`，又拿这个函数当 prop 时，引用稳定才跳得过。没有这种子组件，不必包。

```tsx
function Page({ id }: { id: string }) {
  const save = useCallback(() => {
    console.log(id);
  }, [id]);
  return <button type="button" onClick={save}>保存</button>;
}
```

### 不要先把每个值都包进 memo

包了 `memo` 的子组件，只要有一个 prop 每次都是新对象或新函数，比较就失败。先少画 DOM，再谈缓存。React Compiler（2025-10）是构建插件，本仓库没有默认打开。

```tsx
const Row = memo(function Row({ name }: { name: string }) {
  return <li>{name}</li>;
});

function List({ name }: { name: string }) {
  return <Row name={name} />;
}
```

### Provider 的 value 要稳定

每次渲染都写新对象，所有 `useContext` 的子组件都会重画。把 state 自己当 value，或把对象放进 `useMemo`。

```tsx
function App() {
  const [user, setUser] = useState({ name: 'Ada' });
  return (
    <UserContext.Provider value={user}>
      <button type="button" onClick={() => setUser({ name: 'Grace' })}>
        换人
      </button>
    </UserContext.Provider>
  );
}
```

### 和 class 生命周期只是大致对应

`useEffect(..., [])` 在挂载后也会跑。`componentDidUpdate` 第一次挂载时不跑。迁移时多看一眼。对照表的 class 写法在第 5 章。

```tsx
function User({ id }: { id: string }) {
  useEffect(() => {
    load(id);
  }, [id]);
  return <p>{id}</p>;
}
```

## 高级

日常页面可以晚一点用。这些 Hook 都已经稳定，写到无障碍 id、大列表、外部 store、或 19 的表单时再拿出来。

### useImperativeHandle 只露出少数方法

父组件通过 ref 调 `focus`，拿不到整个 DOM。**≥19** 时 ref 可以当普通 prop，见第 8 章。

```tsx
function Field({ ref }: { ref: React.Ref<{ focus: () => void }> }) {
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({
    focus() {
      input.current?.focus();
    },
  }));
  return <input ref={input} />;
}
```

### useId 生成一对稳定 id

给 `label` 和 input 配对。不要拿它当列表 `key`。**≥18**。**19.2** 的前缀是 `_r_`。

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

### useTransition 把慢更新标成可以让一让

输入立刻写进紧急 state。筛选放进 `startTransition`，大列表可以被点击打断。需要 `createRoot`。**≥18**。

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
          setQuery(e.target.value);
          startTransition(() => setFilter(e.target.value));
        }}
      />
      {isPending ? <p>筛选中</p> : <p>{filter}</p>}
    </>
  );
}
```

### useDeferredValue 把一份值推迟传下去

你已经有紧急的 `query`。列表用滞后的那一份，空闲再跟上。**≥18**。

```tsx
function Search({ query }: { query: string }) {
  const deferred = useDeferredValue(query);
  return <HugeList query={deferred} />;
}
```

### useSyncExternalStore 读外部存储的快照

浏览器 API 或自写 store 不在 React state 里时，用它订阅。并发渲染下能读到一致的一份。状态库作者才会常写。**≥18**。

```tsx
function Online() {
  const on = useSyncExternalStore(
    (cb) => {
      window.addEventListener('online', cb);
      window.addEventListener('offline', cb);
      return () => {
        window.removeEventListener('online', cb);
        window.removeEventListener('offline', cb);
      };
    },
    () => navigator.onLine,
  );
  return <p>{on ? '在线' : '离线'}</p>;
}
```

### use 可以读 Context，也可以读 Promise

**≥19**。和别的 Hook 不同，它可以写在 `if` 后面。Promise 还没完成时会挂起，上面要有 `Suspense`。每次渲染都 `fetch()` 出新 Promise，会反复挂起。

```tsx
function Title({ fancy }: { fancy: boolean }) {
  if (!fancy) return <p>普通</p>;
  const theme = use(ThemeContext);
  return <p>{theme}</p>;
}
```

### useActionState 拿上一次的结果和 pending

提交函数的参数是上一次的 state 和 `FormData`。返回值成为下一次的 state。**≥19**。表单场景在第 8 章。

```tsx
function Editor() {
  const [error, submit, pending] = useActionState(async (_prev: string | null, formData: FormData) => {
    return save(String(formData.get('name')));
  }, null);
  return (
    <form action={submit}>
      <button type="submit" disabled={pending}>保存</button>
      {error ? <p>{error}</p> : null}
    </form>
  );
}
```

### useOptimistic 先把预计的结果画出来

请求还在飞时，界面用乐观值。失败后回到原来的 state。更新要包在 transition 里。**≥19**。

```tsx
function TodoAdd({ todos }: { todos: string[] }) {
  const [optimistic, addOptimistic] = useOptimistic(todos, (current, text: string) => [...current, text]);
  function onAdd(text: string) {
    startTransition(() => {
      addOptimistic(text);
    });
  }
  return <button type="button" onClick={() => onAdd('新事项')}>{optimistic.length}</button>;
}
```

### useEffectEvent 让回调读到最新值，却不重新订阅

**≥19.2**。连接只跟 `roomId` 走。主题变了，不重新连接，回调里仍能读到新主题。不要把它写进依赖数组。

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

## 看完你应该能

- 在组件顶层调用 Hook，并用更新函数避开陈旧的 `n`
- 写出带清理函数的 `useEffect`，依赖写成 `[]` 或 `[id]`
- 用 `useRef`、`useContext`、`useReducer` 和自定义 Hook 组织逻辑
- 在测过慢、或要稳住 `memo` 子组件时才写 `useMemo` / `useCallback`
- 说出 `useTransition` 和 `useDeferredValue` 是 18，`use`、`useActionState`、`useOptimistic` 是 19
- 知道开发时 Strict Mode 会让 effect 执行、清理、再执行
