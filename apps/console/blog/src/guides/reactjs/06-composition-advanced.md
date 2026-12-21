# 6. 组合进阶：Context、ref、Portal、Suspense

这一章把组件拼成真正的界面。新 Context **≥16.3**。`useContext`、`useRef` **≥16.8**。Portal **≥16.0**。`memo`、`lazy`、`Suspense` **≥16.6**。旧 Context（`contextTypes` / `getChildContext`）在 **19** 移除。

组合的意思是：用 props 和 `children` 把块拼起来。新代码不靠 class 继承去扩展一个按钮。

## 入门

### children 把里面的块交给外层排版

外层决定边距和标题。里面放什么，由调用的人写。

```tsx
function Card({ children }: { children: React.ReactNode }) {
  return <section className="card">{children}</section>;
}

function Page() {
  return (
    <Card>
      <h2>标题</h2>
      <p>正文</p>
    </Card>
  );
}
```

### 具名属性是插槽

一块界面有固定的头、脚、操作区时，用分开的 prop，比一个大 `children` 更清楚。

```tsx
function Dialog({ title, footer }: { title: React.ReactNode; footer: React.ReactNode }) {
  return (
    <section>
      <header>{title}</header>
      <footer>{footer}</footer>
    </section>
  );
}
```

### 组件也可以当 prop 传

图标、空状态这种可替换的块，传一个组件或一个节点都行。

```tsx
function Frame({ icon }: { icon: React.ReactNode }) {
  return (
    <p>
      {icon}
      工具
    </p>
  );
}

function Page() {
  return <Frame icon={<span>★</span>} />;
}
```

### 两块要看同一份数据时，state 放到最近的父组件

父组件保存数据，用 props 传下去，用回调接上来。这叫提升 state。只有一处用的开关，留在那个组件里。

```tsx
function Page() {
  const [temp, setTemp] = useState(20);
  return (
    <>
      <input value={temp} onChange={(e) => setTemp(Number(e.target.value))} />
      <p>{temp} ℃</p>
    </>
  );
}
```

### 受控组件的值由父组件决定

父组件传入 `value` 和 `onChange`。子组件不私存一份当前字。

```tsx
function Field({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <input value={value} onChange={(e) => onChange(e.target.value)} />;
}
```

### 非受控组件自己记住初值之后的字

父组件只给 `defaultValue`。之后 DOM 或组件内部的 state 管当前值。

```tsx
function Field({ defaultValue }: { defaultValue: string }) {
  const [value, setValue] = useState(defaultValue);
  return <input value={value} onChange={(e) => setValue(e.target.value)} />;
}
```

## 初级

### 真正交给 DOM 的非受控，用 defaultValue

不写 `value` 时，输入框挂上之后不再受 React 的值控制。提交时用 `FormData` 或 ref 去读。

```tsx
function Search() {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        console.log(String(new FormData(e.currentTarget).get('q')));
      }}
    >
      <input name="q" defaultValue="Ada" />
    </form>
  );
}
```

### 中途从非受控改成受控会警告

一开始没有 `value`，后来又加上 `value`，React 认为这个控件换了模式。一开始就选定一种。

```tsx
function Field() {
  const [value, setValue] = useState('Ada');
  return <input value={value} onChange={(e) => setValue(e.target.value)} />;
}
```

### 兄弟要同步时，两份输入共用父组件的 state

一边改，另一边读同一份。全名在渲染时算出来。

```tsx
function Page() {
  const [first, setFirst] = useState('Ada');
  const [last, setLast] = useState('Lovelace');
  return (
    <>
      <input value={first} onChange={(e) => setFirst(e.target.value)} />
      <input value={last} onChange={(e) => setLast(e.target.value)} />
      <p>{`${first} ${last}`}</p>
    </>
  );
}
```

### 不必为了「以后可能共享」先提升

数据只在一个输入框里用，state 就放在那里。跨很多层的主题和当前用户，再用 Context。

```tsx
function SearchBox() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

### render props 把「怎么画」交给调用方

父组件传入一个函数。子组件算出位置或数据，再调用这个函数。旧代码里常见。新代码更常写成自定义 Hook，数据仍由调用方画。

```tsx
function Mouse({ children }: { children: (pos: { x: number; y: number }) => React.ReactNode }) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  return (
    <div onMouseMove={(e) => setPos({ x: e.clientX, y: e.clientY })}>
      {children(pos)}
    </div>
  );
}
```

### 高阶组件是包一层的函数

`withLoading(Comp)` 返回一个新组件。旧代码用它注入路由或权限。新代码把「是否加载中」写成 `children` 或一个 Hook，调用处自己分支。

```tsx
function withLoading<P extends { loading?: boolean }>(View: (props: P) => React.ReactNode) {
  return function Loaded(props: P) {
    if (props.loading) return <p>加载中</p>;
    return View(props);
  };
}
```

### Context 避免把当前用户逐层手传

上面提供一份值。下面谁要用，谁自己 `useContext`。中间的布局组件不用认识这个字段。

```tsx
const UserContext = createContext('访客');

function Avatar() {
  const name = useContext(UserContext);
  return <p>{name}</p>;
}
```

### ref 拿到 DOM，改它不会触发渲染

点按钮时调用 `focus`。`ref.current` 在提交之后才有节点。

```tsx
function SearchBox() {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={ref} />
      <button type="button" onClick={() => ref.current?.focus()}>
        聚焦
      </button>
    </>
  );
}
```

## 中级

### 插槽可以有默认内容

调用方没传 `footer` 时，用一块默认的按钮。传了就用调用方的。

```tsx
function Dialog({ footer = <button type="button">关闭</button> }: { footer?: React.ReactNode }) {
  return <footer>{footer}</footer>;
}
```

### 布局组件不要关心里面的数据

列表页、详情页都放进同一个 `Shell`。`Shell` 只排 `children`，不读业务字段。

```tsx
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header>站点</header>
      <main>{children}</main>
    </>
  );
}
```

### Provider 的 value 用稳定引用

每次渲染都写 `{ user }` 这种新对象，读了 Context 的组件都会重画。把 `user` 这份 state 直接当 value。

```tsx
function App() {
  const [user, setUser] = useState({ name: 'Ada' });
  return (
    <UserContext.Provider value={user}>
      <Avatar />
    </UserContext.Provider>
  );
}
```

### 类组件用 contextType 或 Consumer

`static contextType` 只能订一份，**≥16.6**。新代码用 `useContext`。旧 Context API 在 **19** 移除。

```tsx
function Title() {
  return (
    <UserContext.Consumer>
      {(name) => <h1>{name}</h1>}
    </UserContext.Consumer>
  );
}
```

### 19 之前函数组件用 forwardRef 转 ref

ref 曾经不是普通 prop。**≥16.3** 用 `forwardRef` 包一层。**≥19** 可以直接声明 `ref` 参数，见第 8 章。还要兼容 18 的库会继续写 `forwardRef`。

```tsx
const Field = forwardRef<HTMLInputElement, { label: string }>(function Field({ label }, ref) {
  return (
    <label>
      {label}
      <input ref={ref} />
    </label>
  );
});
```

### 回调 ref 在节点挂上和卸下时各调用一次

参数先是节点，卸下时是 `null`。动态列表里偶尔见到。`createRef` 给 class。

```tsx
function Field() {
  return (
    <input
      ref={(node) => {
        if (node) node.focus();
      }}
    />
  );
}
```

### Portal 把 DOM 挂到别的父节点

弹层放到 `document.body`，父级 `overflow: hidden` 裁不到它。React 树仍算原来的父组件。本仓库 Antd Modal 底层就是 Portal。

```tsx
function Modal({ children }: { children: React.ReactNode }) {
  return createPortal(children, document.body);
}
```

### Portal 里的点击仍按 React 树往上走

DOM 在 `body` 下，`onClick` 仍会冒泡到 React 里的父组件。Context 也按 React 树读。

```tsx
function Page() {
  return (
    <div onClick={() => console.log('页')}>
      <Modal>
        <button type="button">关闭</button>
      </Modal>
    </div>
  );
}
```

## 高级

日常页面可以晚一点用。弹层、拆包、以及读旧的高阶组件时再用。普通表单用上面的插槽和提升 state 就够。

### lazy 配合 Suspense 先显示一块备用界面

`lazy` 只支持默认导出。代码还在来的时候，最近的 `Suspense` 显示 `fallback`。没有 fallback 会往上找。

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

### 16.6 的 Suspense 用来等代码

自己在渲染里抛一个 Promise 去等数据，客户端缺少缓存时会反复挂起。**19** 的 `use(promise)` 要配稳定的 Promise，见第 8 章。本仓库页面更常见的是路由级的 `lazy`。

```tsx
function Page() {
  return (
    <Suspense fallback={<p>加载中</p>}>
      <Editor />
    </Suspense>
  );
}
```

### 图表库留一块 DOM，在 effect 里创建

React 不再改这块子树。卸掉组件时销毁实例。这是接非 React 库的办法。

```tsx
function ChartBox() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chart = new Chart(ref.current!);
    return () => chart.dispose();
  }, []);
  return <div ref={ref} />;
}
```

### cloneElement 会改子元素的 props

旧代码用它给唯一的子节点塞 `className`。新代码把要加的东西做成插槽，或让子组件自己接收 prop。

```tsx
function Box({ children }: { children: React.ReactElement<{ className?: string }> }) {
  return cloneElement(children, { className: 'box' });
}
```

### 高阶组件会多一层，类型和 ref 都更绕

包一层之后，外面要 `forwardRef` 才能把 ref 传进去。静态方法也不会自动跟过去。新代码用 Hook 取出数据，JSX 留在调用处。

```tsx
function useLoading(loading: boolean) {
  return loading ? '加载中' : '就绪';
}

function Save({ loading }: { loading: boolean }) {
  return <button type="button">{useLoading(loading)}</button>;
}
```

### 一个巨大的 Context 不适合高频输入

value 一变，所有消费者都渲染。输入框的每个字留在局部 state。主题、当前用户、语言才放进 Context。本仓库语言在 `@packages/i18n` 的 `I18nProvider`。

```tsx
function SearchBox() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

### memo 跳过的是渲染，不是组合方式

`memo`（**≥16.6**）浅比较 props。父组件每次传入新函数时，比较失败。组合解决的是块怎么拼，不是怎么少渲染。

```tsx
const Row = memo(function Row({ name }: { name: string }) {
  return <li>{name}</li>;
});
```

### Profiler 看这一块提交花了多久

**≥16.9**。`onRender` 会在提交后被调用。平时不要包在业务 JSX 上。错误边界的写法在第 5 章。

```tsx
function Home() {
  return (
    <Profiler id="Home" onRender={() => console.log('提交')}>
      <h1>首页</h1>
    </Profiler>
  );
}
```

## 看完你应该能

- 用 `children` 和具名插槽拼布局，而不是继承一个组件
- 把两份要同步的 state 提升到最近的父组件
- 分清受控的 `value` / `onChange` 和非受控的 `defaultValue`
- 读懂 render props 和高阶组件，新代码改成 Hook 或组合
- 用 Context 传当前用户，并用稳定的 value
- 用 ref 聚焦，用 Portal 挂弹层，用 `lazy` 和 `Suspense` 显示加载中
