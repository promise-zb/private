# 2. 核心思想与 JSX

**版本基线：** JSX、组件、props 从一开始就有。函数组件 **≥0.14**。带 state 的函数组件要 **≥16.8**。Fiber **≥16.0（2017-09）**。新 JSX 运行时 **≥17**。

React 画界面。你描述「数据是这样时，界面长那样」。数据变了，组件函数再跑一遍，React 去改 DOM。路由和请求在第 9 章。

## 入门

### 元素是描述

元素是一份「要什么节点」的描述，不是页面上已经存在的那个 DOM 节点。

```tsx
function App() {
  const el = <p>你好</p>;
  return el;
}
```

### 组件是函数

组件是一个函数。参数是别人传来的数据。返回值是这一小块界面的描述。

```tsx
function Hello({ name }: { name: string }) {
  return <p>你好，{name}</p>;
}

export function App() {
  return <Hello name="Ada" />;
}
```

### JSX 是 JavaScript 表达式

JSX 写在 JS 里，花括号里放表达式，结果会嵌进那一块界面。

```tsx
function Price({ cents }: { cents: number }) {
  const yuan = (cents / 100).toFixed(2);
  return <p>金额 {yuan}</p>;
}
```

### 组件名要大写开头

小写开头会被当成 HTML 标签。自己的组件用大写开头。

```tsx
function hello() {
  return <p>你好</p>;
}

function App() {
  return <p>{hello()}</p>;
}
```

### props 是只读参数

父组件把数据放在标签属性上，子组件从参数里读，子组件不要改这份对象。

```tsx
function User({ user }: { user: { name: string } }) {
  return <p>{user.name}</p>;
}

function App() {
  return <User user={{ name: 'Ada' }} />;
}
```

### children 是标签中间的内容

写在开始标签和结束标签之间的东西，会进 `children` 这个 prop。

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

### 数据往下走，改动往上交

子组件要改父组件的数据时，调用父组件传来的函数。数据仍放在父组件。

```tsx
function Child({ onAdd }: { onAdd: () => void }) {
  return (
    <button type="button" onClick={onAdd}>
      加一
    </button>
  );
}

function Parent() {
  const [n, setN] = useState(0);
  return (
    <>
      <p>{n}</p>
      <Child onAdd={() => setN((v) => v + 1)} />
    </>
  );
}
```

### 同一份输入画出同一份界面

渲染过程只根据这次的 props 算出界面。请求、改标题、订阅，放到后面的 effect 或事件里。

```tsx
function Price({ cents }: { cents: number }) {
  return <p>{(cents / 100).toFixed(2)}</p>;
}
```

## 初级

### 第一次渲染就是调用组件

React 调用你的函数，拿到元素，再创建对应的 DOM。

```tsx
function App() {
  return <h1>工具</h1>;
}
```

### 数据变了会再调用组件

父组件重新渲染，或这个组件的 state 变了，函数会再跑一遍。你不用自己 `querySelector` 改文字。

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

### 用三元决定画哪一块

两种样子互斥时，用三元表达式返回其中一块。

```tsx
function Notice({ count }: { count: number }) {
  return count > 0 ? <p>{count} 条</p> : <p>没有通知</p>;
}
```

### 提前 return 也能分岔

整块都不该出现时，在函数前部直接返回另一块界面。

```tsx
function Home({ user }: { user: { name: string } | null }) {
  if (!user) return <p>请先登录</p>;
  return <h1>{user.name}</h1>;
}
```

### 0 会被画出来

`false`、`null`、`undefined`、`true` 不占位置。数字 `0` 会画出来。

```tsx
function List({ count }: { count: number }) {
  return <section>{count > 0 ? <p>{count} 条</p> : <p>没有通知</p>}</section>;
}
```

### 列表用 map 逐项描述

数组里的每一项变成一个元素。过滤先做完，再 `map`。

```tsx
function UserList({ users }: { users: { id: string; name: string }[] }) {
  return (
    <ul>
      {users.map((u) => (
        <li key={u.id}>{u.name}</li>
      ))}
    </ul>
  );
}
```

### key 标记「这是同一项」

同一层兄弟之间，`key` 告诉 React 哪一项还是上次那一项。用这一项自己的稳定 id。

```tsx
function Titles({ rows }: { rows: { id: string; title: string }[] }) {
  return (
    <ul>
      {rows.map((row) => (
        <li key={row.id}>{row.title}</li>
      ))}
    </ul>
  );
}
```

### 点下去是调用父组件的函数

事件写成 `on` 加大写开头。子组件把事件交给父组件传来的函数，自己不藏一份数据。

```tsx
function SaveButton({ onSave }: { onSave: () => void }) {
  return (
    <button type="button" onClick={onSave}>
      保存
    </button>
  );
}
```

### 属性名用小驼峰

`class` 写成 `className`。`for` 写成 `htmlFor`。`style` 是对象，数字一般按像素。

```tsx
function Box() {
  return (
    <label htmlFor="name" className="field" style={{ marginTop: 8 }}>
      名称
      <input id="name" />
    </label>
  );
}
```

## 中级

### 更新时按层比较

某处数据变了之后，组件函数再跑，得到新的元素树。React 在同一层看 `type` 和 `key`，再决定改哪一个 DOM。

```tsx
function Page({ show }: { show: boolean }) {
  return show ? <p>开</p> : <span>关</span>;
}
```

### 位置变了，key 还认得出原来那一项

列表插入、删除、排序时，稳定 `key` 让每一项的输入留在自己身上。

```tsx
function Rows({ people }: { people: { id: string; name: string }[] }) {
  return (
    <ul>
      {people.map((p) => (
        <li key={p.id}>
          {p.name}
          <input />
        </li>
      ))}
    </ul>
  );
}
```

### 下标 key 跟着格子走

`key` 用数组下标时，它标记的是「第几格」，不是「哪一个人」。前面插入一行，后面格子的输入会串位。只追加、不重排的列表，下标才凑合。

```tsx
function Rows({ people }: { people: { id: string; name: string }[] }) {
  return (
    <ul>
      {people.map((p, index) => (
        <li key={index}>
          {p.name}
          <input />
        </li>
      ))}
    </ul>
  );
}
```

### key 写在 map 的那一层

`key` 放在 `map` 直接返回的那个元素上。放进子组件内部，这一层兄弟仍然没有身份。

```tsx
function UserRow({ name }: { name: string }) {
  return <li>{name}</li>;
}

function UserList({ users }: { users: { id: string; name: string }[] }) {
  return (
    <ul>
      {users.map((u) => (
        <UserRow key={u.id} name={u.name} />
      ))}
    </ul>
  );
}
```

### 父组件重渲染，子函数也会再跑

默认情况下，父组件再跑一遍，子组件函数也会再跑。props 没变，并不等于函数没被调用。

```tsx
function Child({ name }: { name: string }) {
  return <p>{name}</p>;
}

function Parent() {
  const [n, setN] = useState(0);
  return (
    <>
      <button type="button" onClick={() => setN((v) => v + 1)}>
        {n}
      </button>
      <Child name="Ada" />
    </>
  );
}
```

### 短 Fragment 不额外包一层

要并排返回多块、又不想多一个 DOM 节点时，用 `<>`。短写法不能加 `key`。要 key 时用 **≥16.0** 的 `<Fragment key={id}>`，短语法从 **16.2** 起。

```tsx
function Pair() {
  return (
    <>
      <span>左</span>
      <span>右</span>
    </>
  );
}
```

### 剩下的属性可以展开

固定属性先写。`{...rest}` 放后面时，同名属性会盖住前面的。

```tsx
function Button({ children, ...rest }: React.ComponentProps<'button'>) {
  return (
    <button type="button" {...rest}>
      {children}
    </button>
  );
}
```

### 默认值写在参数上

缺省的 prop 用参数默认值。**≥19** 的函数组件用这种写法。

```tsx
function Avatar({ size = 40 }: { size?: number }) {
  return <span style={{ fontSize: size }}>A</span>;
}
```

### 点击会先经过子节点，再经过父节点

React 按组件树往上调用 `onClick`。子节点的处理函数先跑。

```tsx
function App() {
  return (
    <div onClick={() => console.log('父')}>
      <button type="button" onClick={() => console.log('子')}>
        点我
      </button>
    </div>
  );
}
```

### stopPropagation 停在这一层

子节点调用 `e.stopPropagation()` 之后，父节点的 `onClick` 不会再跑。

```tsx
function App() {
  return (
    <div onClick={() => console.log('父')}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          console.log('子');
        }}
      >
        点我
      </button>
    </div>
  );
}
```

## 高级

日常页面可以晚一点用。下面这些规则仍然要会，读到重置、开发双调用、或别人问「React 改了哪一块 DOM」时用得上。

### 换 key 会拆掉旧的，再挂一块新的

`key` 变了，React 认为这是另一项。里面的 state 清空，effect 重新挂上。

```tsx
function Tabs({ tab }: { tab: string }) {
  return <Editor key={tab} />;
}

function Editor() {
  const [text, setText] = useState('');
  return <input value={text} onChange={(e) => setText(e.target.value)} />;
}
```

### 元素上能看到 type、props 和 key

JSX 编译之后大致是 `{ type, props, key }`。`type` 是 `'div'` 时对应 DOM。`type` 是函数时，React 调用那个函数。

```tsx
function App() {
  return <Hello name="Ada" />;
}

function Hello({ name }: { name: string }) {
  return <p>{name}</p>;
}
```

### 同一位置的 type 变了，整棵子树换掉

上一轮这里是 `p`，这一轮是 `span`，React 卸掉 `p` 里面的 state，再挂 `span`。

```tsx
function Status({ ok }: { ok: boolean }) {
  return ok ? <p>成功</p> : <span>失败</span>;
}
```

### 15 必须把这次更新跑完

**15** 的堆栈调和器一次更新要从头走到尾。**16.0 Fiber** 起可以把这次渲染拆成小段。**18** 可以丢掉还没画完的渲染，先处理点击。源码在 [react-source](../react-source/README.md)。

```tsx
function App() {
  const [n, setN] = useState(0);
  return (
    <button type="button" onClick={() => setN((v) => v + 1)}>
      {n}
    </button>
  );
}
```

### 开发时 Strict Mode 会多走一轮

**≥16.3** 就有 `StrictMode`。**18** 起，开发环境会挂上、卸掉、再挂上，用来看 effect 有没有清理。生产包不会故意走两遍。

```tsx
import { StrictMode } from 'react';

function Root() {
  return (
    <StrictMode>
      <App />
    </StrictMode>
  );
}
```

### 本仓库的 JSX 不需要为了标签引入 React

经典 `"jsx": "react"` 会变成 `React.createElement`。**≥17** 的 `"jsx": "react-jsx"` 用 `react/jsx-runtime`。本仓库 `packages/ts-config` 用的是后者。Hook 仍然要自己 import。

```tsx
import { useState } from 'react';

function Counter() {
  const [n, setN] = useState(0);
  return <p>{n}</p>;
}
```

### 渲染过程里不要改页面

函数正在跑的时候，DOM 还不一定是这一轮的结果。要读节点，用 ref，放到 effect 里。

```tsx
function Title() {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = ref.current?.textContent ?? '';
  }, []);
  return <h1 ref={ref}>工具</h1>;
}
```

### 只有一个子节点时，children 不是数组

一个子节点就是那个节点。多个子节点才是数组。要遍历时先看 `Children` 的用法，多数页面直接写死插槽更清楚，见第 6 章。

```tsx
function Only({ children }: { children: React.ReactNode }) {
  return <div>{children}</div>;
}

function App() {
  return (
    <Only>
      <p>一段</p>
    </Only>
  );
}
```

## 看完你应该能

- 写出大写开头的函数组件，用 props 和 `children` 拼一块界面
- 说出渲染就是再调用函数，React 再按 `type` 和 `key` 改 DOM
- 用三元和提前 `return` 做条件界面，并避开页面上多余的 `0`
- 给列表一个稳定 `key`，并说明下标 key 为什么会串输入
- 把点击交给父组件传入的函数，形成单向数据流
- 用 `key` 重置一块子树，并知道开发时 Strict Mode 会让 effect 多走一轮
