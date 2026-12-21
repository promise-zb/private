# 5. 类组件与生命周期

**版本：** 类组件从 **0.13 / 0.14** 起就是当时的主流。**16.3（2018-03）** 换了一批生命周期。**16.8** 之后，新能力主要加在 Hooks 上。

新页面用函数组件。这一章用来读旧代码、旧的 Antd 示例，以及 Error Boundary。只有这一章的例子用 `class`。

## 入门

### 类组件继承 Component

`render` 返回界面。`this.props` 是外面传的。`this.state` 是自己记的。`setState` 之后会再 `render`。

```tsx
import { Component } from 'react';

class Counter extends Component<{ title: string }, { n: number }> {
  state = { n: 0 };
  inc = () => this.setState((s) => ({ n: s.n + 1 }));
  render() {
    return (
      <button type="button" onClick={this.inc}>
        {this.props.title}: {this.state.n}
      </button>
    );
  }
}
```

### constructor 只记一次初值

`props` 先交给 `super`。后面父组件传入新 props，不会再跑构造函数。类字段 `state = { n: 0 }` 是同一件事。

```tsx
constructor(props: { title: string }) {
  super(props);
  this.state = { n: 0 };
}
```

### render 只负责描述界面

它根据 `this.props` 和 `this.state` 返回元素。这里不要 `setState`，也不要发请求。一次更新里它可能跑多次。

```tsx
render() {
  return <p>{this.props.title}</p>;
}
```

### setState 可以传对象，也可以传函数

传函数时，参数是已经排队的上一次 state。不要给 `this.state` 直接赋值。

```tsx
inc = () => {
  this.setState((s) => ({ n: s.n + 1 }));
};
```

### 对象形式的 setState 会浅合并

你只写 `{ city: '上海' }` 时，`name` 还留着。函数组件的 `useState` 换对象时要自己展开，类组件这一步由 `setState` 做。

```tsx
setCity = () => {
  this.setState({ city: '上海' });
};
```

### 挂上、更新、拿掉是三条线

挂载：`constructor` → `getDerivedStateFromProps` → `render` → `componentDidMount`。更新再经过 `shouldComponentUpdate` 和 `getSnapshotBeforeUpdate`。拿掉走 `componentWillUnmount`。

```tsx
componentDidMount() {
  this.load(this.props.id);
}
```

## 初级

### componentDidMount 在第一次出现在页面上之后

请求、定时器、量 DOM，放在这里。`render` 可能跑很多次，不要放请求。

```tsx
componentDidMount() {
  this.timer = window.setInterval(() => this.tick(), 1000);
}
```

### componentDidUpdate 在之后的每次更新后

它不会在第一次挂载时跑。`id` 变了要重新加载时，先和 `prevProps.id` 比。

```tsx
componentDidUpdate(prevProps: { id: string }) {
  if (prevProps.id !== this.props.id) {
    this.load(this.props.id);
  }
}
```

### componentWillUnmount 在拿掉时清理

清掉定时器、退订、取消请求。不清的话，卸掉以后还会 `setState`。

```tsx
componentWillUnmount() {
  if (this.timer) window.clearInterval(this.timer);
}
```

### 交给 onClick 的方法要绑上 this

普通方法在点击时 `this` 可能是 `undefined`。用类字段箭头函数，或在构造函数里 `bind`。

```tsx
inc = () => {
  this.setState((s) => ({ n: s.n + 1 }));
};
```

### 渲染时写箭头函数也能带上 this

`onClick={() => this.inc()}` 能调用到实例。每次 `render` 都是一个新函数。

```tsx
render() {
  return (
    <button type="button" onClick={() => this.inc()}>
      {this.state.n}
    </button>
  );
}
```

### setState 不会立刻改好 this.state

下一行仍可能读到旧值。连点要用函数形式。同一次事件里的多次 `setState` 会并成一次渲染。

```tsx
inc = () => {
  this.setState((s) => ({ n: s.n + 1 }));
  this.setState((s) => ({ n: s.n + 1 }));
};
```

### PureComponent 浅比较 props 和 state

相等就跳过这次更新。**≥15.3**。函数组件里对应 `memo`。比较是浅的，内层对象换字段不算换。

```tsx
class Row extends PureComponent<{ name: string }> {
  render() {
    return <li>{this.props.name}</li>;
  }
}
```

### 列表的 key 在 JSX 上，不在类里面

类实例跟着那一项走，靠的是父组件 `map` 时给的 `key`。规则和第 2 章相同。

```tsx
render() {
  return this.props.rows.map((row) => <li key={row.id}>{row.name}</li>);
}
```

## 中级

### shouldComponentUpdate 可以跳过这次渲染

返回 `false` 时，这次不 `render`，子组件也不走。写错了，界面会停在旧数据。新代码更常把判断交给数据放哪，而不是先写这个方法。

```tsx
shouldComponentUpdate(nextProps: { n: number }) {
  return nextProps.n !== this.props.n;
}
```

### getDerivedStateFromProps 是静态方法

**≥16.3**。没有 `this`。返回对象就合并进 state，返回 `null` 表示不改。挂载和更新都会走。它很容易变成 props 一份、state 又一份。

```tsx
static getDerivedStateFromProps(props: { n: number }, state: { n: number }) {
  if (props.n === state.n) return null;
  return { n: props.n };
}
```

### props 变了要清空内部输入时，用 key

换一个 `key`，旧实例卸掉，新实例再走构造和挂载。这个静态方法可以不写。

```tsx
function Page({ docId }: { docId: string }) {
  return <Editor key={docId} docId={docId} />;
}
```

### getSnapshotBeforeUpdate 在改 DOM 之前读布局

**≥16.3**。返回值会交给 `componentDidUpdate` 的第三个参数。聊天记录想钉在底部时才会用。函数组件里量高度用 `useLayoutEffect`。

```tsx
getSnapshotBeforeUpdate() {
  const el = this.listRef.current;
  return el ? el.scrollHeight - el.scrollTop : null;
}
```

### componentDidUpdate 用这份快照补滚动

第三个参数就是上一方法的返回值。`null` 表示这次不用补。

```tsx
componentDidUpdate(_prevProps: object, _prevState: object, snapshot: number | null) {
  if (snapshot !== null && this.listRef.current) {
    this.listRef.current.scrollTop = this.listRef.current.scrollHeight - snapshot;
  }
}
```

### 错误边界只接得住渲染时的抛错

子组件在渲染里抛错，边界改 state，换一块备用界面。`onClick`、`setTimeout`、请求回调、服务端渲染，都在它外面。点击里的异常用 `try/catch`。

```tsx
class ErrorBoundary extends Component<{ children: React.ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  render() {
    if (this.state.err) return <p>出错了</p>;
    return this.props.children;
  }
}
```

### componentDidCatch 用来上报

渲染备用界面靠 `getDerivedStateFromError`。记日志、上报，放在 `componentDidCatch`。`info.componentStack` 是组件栈。

```tsx
componentDidCatch(err: Error, info: { componentStack?: string }) {
  console.error(err, info.componentStack);
}
```

### 边界抓不到自己的 render，也抓不到事件

边界自己的 `render` 抛错，要靠更外层的边界。按钮里抛错，用 `try/catch`。函数组件到现在没有官方的 `componentDidCatch`。

```tsx
onClick = () => {
  try {
    this.save();
  } catch (err) {
    console.error(err);
  }
};
```

## 高级

日常页面可以晚一点用。新文件不写这些旧方法。读到老代码时，要能对上它们做了什么。

### Will 系列会在 render 之前同步跑

`componentWillMount`、`componentWillReceiveProps`、`componentWillUpdate` 容易和后来的异步渲染冲突。**16.9** 起改名为 `UNSAFE_*`。19 的依赖里仍可能见到。

```tsx
UNSAFE_componentWillReceiveProps(nextProps: { id: string }) {
  if (nextProps.id !== this.props.id) {
    this.setState({ id: nextProps.id });
  }
}
```

### 旧的 WillMount 改放到挂载之后

原先在 `componentWillMount` 里发的请求，改到 `componentDidMount`。初值放在 `constructor`。不要在将要挂载时订一次、挂载后再订一次。

```tsx
componentDidMount() {
  this.load(this.props.id);
}
```

### 旧的 WillReceiveProps 多半不该把 props 再存进 state

props 已经在 `this.props` 里。再存一份，两份会短暂对不上。要重置内部草稿时，用上面的 `key`。

```tsx
render() {
  return <p>{this.props.id}</p>;
}
```

### 旧的 WillUpdate 改成快照或 DidUpdate

更新前要读滚动高度，用 `getSnapshotBeforeUpdate`。更新后要做事，用 `componentDidUpdate`。

```tsx
componentDidUpdate(prevProps: { id: string }) {
  if (prevProps.id !== this.props.id) this.load(this.props.id);
}
```

### 新代码不写 class，因为新能力在 Hooks 上

state、订阅、context 用第 4 章的 Hook。没有 `this` 要绑。新 API 加在函数组件上。还要写 class 的官方理由，是错误边界。

```tsx
function Counter({ title }: { title: string }) {
  const [n, setN] = useState(0);
  return (
    <button type="button" onClick={() => setN((v) => v + 1)}>
      {title}: {n}
    </button>
  );
}
```

### 字符串 ref 已经删除

`ref="input"` 在 **19** 移除。类组件用 `createRef`（**≥16.3**），或回调 ref。函数组件用 `useRef`。

```tsx
inputRef = createRef<HTMLInputElement>();

focus = () => {
  this.inputRef.current?.focus();
};
```

### 一个类只订一份 contextType

**≥16.6** 的 `static contextType` 只能订一个 context。多个来源用 `Context.Consumer`，或改成函数组件的 `useContext`。旧的 `getChildContext` 在 **19** 移除。

```tsx
class Title extends Component {
  static contextType = ThemeContext;
  render() {
    return <h1>{this.context}</h1>;
  }
}
```

### 维护时按三条线对，不必先把文件全部改完

先找 `componentDidMount` 里的请求，再找 `componentWillUnmount` 里的清理，再找 `render` 读的 props。对应的函数组件写法在第 4 章的对照。

```tsx
componentDidMount() {
  this.load(this.props.id);
}

componentWillUnmount() {
  this.cancelled = true;
}
```

## 看完你应该能

- 读一个带 `render`、`this.props` 和 `setState` 的类，并说出挂载、更新、卸载的顺序
- 把请求放在 `componentDidMount`，把 `id` 变化放在 `componentDidUpdate`，把清理放在 `componentWillUnmount`
- 用类字段箭头函数绑上 `this`，并用函数形式的 `setState` 连点
- 写出最小的错误边界，并说明它抓不住点击和定时器
- 用 `key` 重置子树，而不是把 props 再抄进 `getDerivedStateFromProps`
- 认出 `UNSAFE_*` 和字符串 ref，新文件改用函数组件
