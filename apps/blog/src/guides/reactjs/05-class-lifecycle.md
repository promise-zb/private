# 5. 类组件与生命周期

**版本：** 类组件从 **0.13 / 0.14** 起就是当时的主流。**16.3（2018-03）** 换了一批生命周期。**16.8** 之后，新能力主要加在 Hooks 上。

新页面用函数组件。这篇是为了读懂旧代码、旧的 Antd 示例，以及 Error Boundary。只有这一章的例子用 `class`。

## 入门

类组件是一个继承 `Component` 的类。`render` 返回界面。`this.props` 是外面传的。`this.state` 是自己记的。`setState` 之后会再 `render`。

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

点按钮，标题旁边的数字加 1。

`setState` 可以传对象，也可以传函数。传函数时，拿到的是已经排队的上一次 state。不要给 `this.state` 直接赋值。

可以先不管：`getDerivedStateFromProps`、`UNSAFE_`、Error Boundary 怎么抓错误。新功能先写 Hook。

## 初级

读一个类时，按「挂上、更新、拿掉」三条线找。

挂载：`constructor` → `static getDerivedStateFromProps`（**≥16.3**，更新时也会走）→ `render` → `componentDidMount`。

更新：`getDerivedStateFromProps` → `shouldComponentUpdate` → `render` → `getSnapshotBeforeUpdate`（**≥16.3**，DOM 改之前）→ `componentDidUpdate(prevProps, prevState, snapshot)`。

拿掉：`componentWillUnmount`。

```tsx
inc = () => this.setState((s) => ({ n: s.n + 1 }));
```

连点也不会丢次数。同一次事件里写 `this.setState({ n: this.state.n + 1 })`，可能还是旧的 `n`。`setState` 不会马上改好 `this.state`。

```tsx
componentDidMount() {
  this.load(this.props.id);
}
```

组件第一次出现在页面上之后再加载。不要在 `render` 里发请求。`render` 可能跑很多次。

```tsx
componentWillUnmount() {
  if (this.timer) clearInterval(this.timer);
}
```

组件被拿掉时清掉定时器。不清的话，卸掉以后还会 `setState`。

```tsx
constructor(props: { title: string }) {
  super(props);
  this.state = { n: 0 };
}
```

这和类字段 `state = { n: 0 }` 是同一件事，只在创建实例时记一次初值。`props` 要先交给 `super`。后面父组件传入的新 props 不会再跑构造函数。

`render` 只根据 `this.props` 和 `this.state` 返回元素。不要在 `render` 里 `setState`，也不要发请求。一次更新里它可能跑多次，写了就会循环或重复请求。

`id` 变了要重新加载时，用 `componentDidUpdate`。先拿 `prevProps.id` 和 `this.props.id` 比较，不一样再 `this.load`。它不会在第一次挂载时跑，所以初次加载仍放在 `componentDidMount`。

最常见的错：把普通方法交给 `onClick`，运行时 `this` 是 `undefined`。用上面这种类字段箭头函数，或者在构造函数里 `bind`。JSX 里写 `onClick={() => this.inc()}` 也能绑上 `this`，但每次 `render` 都是一个新函数。

`PureComponent`（**≥15.3**）会浅比较 props 和 state，相等就跳过更新。函数组件里对应的是 `memo`。

## 中级

真正还要写 class 的地方，主要是包住一块可能渲染出错的子树。函数组件到现在没有官方的 `componentDidCatch`。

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

子组件渲染抛错时，这里改成显示「出错了」，页面其他部分还在。`componentDidCatch(err, info)` 里可以 `console.error(err, info.componentStack)`，用来上报。

什么时候用：一整块页面、一个远程模块、一块你不信任的子树。生产里也常用 `react-error-boundary`，里面仍是 class。

什么时候别用：不要每个按钮包一层。它抓不到事件处理器、`setTimeout`、服务端渲染，也抓不到边界自己的渲染错误。点击里的异常用 `try/catch`。

维护期碰到 class，用第 4 章的对照表翻译成 Hook 即可。不必先把文件全部改完再加功能。

## 高级

`Will` 系列会在 `render` 之前同步跑，容易和后来的异步渲染冲突。**16.9** 起改名为 `UNSAFE_*`。新文件不要写。19 的依赖里仍可能见到，不要复制。

对应关系：

- `componentWillMount`：放到 `constructor`、`componentDidMount`，或下面这个静态方法
- `componentWillReceiveProps`：多半不该把 props 再存进 state
- `componentWillUpdate`：改成 `getSnapshotBeforeUpdate` 或 `componentDidUpdate`

`getDerivedStateFromProps` 是静态方法，没有 `this`。返回对象就合并进 state，返回 `null` 表示不改。它很容易变成「props 一份、state 又一份」。

props 变了要重置内部输入时，用 `key`：

```tsx
function Page({ docId }: { docId: string }) {
  return <Editor key={docId} docId={docId} />;
}
```

换一篇文档，Editor 内部的 state 会清空重来。现在多数页面用函数组件加 `key`，这个静态方法可以不写。

第二件是更新前读布局。业务里很少见，看到再查即可。

```tsx
getSnapshotBeforeUpdate() {
  const el = this.listRef.current;
  return el ? el.scrollHeight : null;
}
```

浏览器改 DOM 之前，把列表高度交出去。`componentDidUpdate` 的第三个参数就是这个数。聊天记录想钉在底部时才会用。现在写函数组件的话，量高度放在 `useLayoutEffect` 里，这个方法可以不写。

错误边界还有一条边界：子组件在渲染时抛错，它才接得住。你在 `onClick` 里抛错，它接不住，要自己 `try/catch`。异步回调、服务端渲染同样在它外面。

## 看完你应该能

- 读懂一个带 `render`、`this.props` 和 `setState` 的类组件
- 指出请求放 `componentDidMount`，清理放 `componentWillUnmount`
- 用类字段箭头函数避免 `this` 丢失
- 写一个最小的 Error Boundary，包住一块子树
- 用 `key={docId}` 重置子组件，而不是写 `getDerivedStateFromProps`
