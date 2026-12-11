# 3. 交互：状态、事件、列表、表单

**版本基线：** 事件和 `setState` 很早就有。下面按 **≥16.8** 的函数组件来写。**17** 起，事件委托挂在根容器上，不再挂在 `document`。微前端里多个 React 实例因此不容易抢同一个 `document`。本仓库的 qiankun 会碰到这件事。

## 入门

`props` 是父组件给的。组件自己要记住的东西放 state：输入框里的字、弹窗开没开、请求结果。

改 state 会排队重渲染。组件函数再跑一遍，界面用新的值画出来。

```tsx
import { useState } from 'react';

function Counter() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN((v) => v + 1)}>{n}</button>;
}
```

点按钮，数字加 1。

`useState(0)` 里的 `0` 只在第一次挂载时用。后面的渲染不会再用它当当前值。贵的初始计算写成 `useState(() => compute())`，函数只跑一次。

新 state 和旧值用 `Object.is` 比下来一样时，React 可以跳过这次重渲染。

可以先不管：批处理、`flushSync`、过期请求、19 的 form Action。

## 初级

每天就这几样：按上次的值更新、受控输入、列表、不要多存一份算得出来的数据。

```tsx
function Counter() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN((v) => v + 1)}>{n}</button>;
}
```

连点也不会丢次数。`setN(n + 1)` 用的是这一轮函数里的 `n`，同一次点击里连续写两次，可能还是旧数字。

```tsx
function Search() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

打一个字，框里就是这个字，`q` 也是这个字。值在 React 里，后面好做校验、清空、禁用提交。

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

每个用户一行。过滤先 `filter` 再 `map`。不要在 `map` 里 `splice` 原数组。

```tsx
function Name({ first, last }: { first: string; last: string }) {
  const fullName = `${first} ${last}`;
  return <p>{fullName}</p>;
}
```

传入名和姓，段落是拼好的全名。全名能算出来，就不要再 `useState` 一份，也不要在 `useEffect` 里 `setFullName`。

事件名是 `on` 加小驼峰：`onClick`、`onChange`。传入函数，不要传入调用结果。捕获阶段用 `onClickCapture`。要取消链接或表单的默认跳转，在处理函数里调用 `e.preventDefault()`，然后再 `save()`。`e` 是 React 的合成事件。**≥17** 不再回收事件对象，异步里读 `e.target` 是安全的。16 及以前才需要 `e.persist()`。

最常见的错：改数组或对象时直接 `list.push(item)`。React 看到的还是原来那份引用，列表不更新。要复制一份再改：`setList([...list, item])`。

对象也一样，改副本，不要改原来的字段。

常见控件：文本和 textarea 用 `value` + `onChange`。checkbox 和 radio 用 `checked`。`select` 用 `value`。文件框让 DOM 自己存，用 ref 读，见高级里的边界。`value` 和 `defaultValue` 不要挂在同一个控件上。

## 中级

两个子块要看同一份数据时，把 state 放到最近的共同父组件。父组件用 props 传下去，用回调接上来。这就是状态提升。

```tsx
function Page() {
  const [first, setFirst] = useState('Ada');
  const [last, setLast] = useState('Lovelace');
  const fullName = `${first} ${last}`;
  return (
    <>
      <input value={first} onChange={(e) => setFirst(e.target.value)} />
      <input value={last} onChange={(e) => setLast(e.target.value)} />
      <p>{fullName}</p>
    </>
  );
}
```

改任意一个框，下面的全名马上变。全名没有第二份 state。

什么时候用：兄弟组件要同步，例如一个输入、一处预览。跨很多层再考虑第 6 章的 Context，或第 9 章的状态库。

什么时候别用：数据只在一个组件里用，就留在那里。也别用 effect 把 `fullName` 再写进 state，那会多一次渲染，还容易短暂对不上。

同一轮点击里多次 `setState`，React 会并成一次渲染。点一次保存，名称和状态一起变，通常只画一轮。**16** 在 React 事件里就会合并。**≥18** 在 `setTimeout`、Promise、原生监听里也会合并，见第 7 章。

## 高级

请求和「非受控」控件，等页面真的要接接口、接文件时再写。现在可以先不背。

`id` 变得很快时，先发出的请求可能后返回。要丢掉过期结果：

```tsx
useEffect(() => {
  let cancelled = false;
  fetchUser(id).then((u) => {
    if (!cancelled) setUser(u);
  });
  return () => {
    cancelled = true;
  };
}, [id]);
```

快速换 `id` 时，旧用户不会盖住新用户。这是 **16.8** 的 `useEffect` 写法，不是 18 才有。也可以用 `AbortController`。

文件选择活在 DOM 里，不适合每个瞬间都受控：

```tsx
function FilePicker() {
  const ref = useRef<HTMLInputElement>(null);
  return <input ref={ref} type="file" />;
}
```

选完文件后，用 `ref.current.files` 去读。`defaultValue` 只在第一次生效。

非要在 `setState` 的下一行就读到新 DOM，才用 `flushSync`。它会打断并发，平时别用。输入非常卡、又确认是大列表时，再看第 7 章的 `useDeferredValue`（**≥18**）。

**≥19** 可以把函数交给 `<form action={fn}>`。纯 SPA 仍可以用 `onSubmit`。本仓库的 Antd 表单继续用 `onSubmit` 就对，见第 8 章。

扩展界面时用 `children`、具名属性，或把组件当 prop 传。自定义 Hook 抽逻辑（**≥16.8**）。不要用 class 继承去「扩展」一个按钮。HOC（`withRouter(Comp)`）是 16 时代留下的，现在多被 Hook 取代。

## 看完你应该能

- 用 `useState` 做计数器，并用函数式更新连点不丢
- 写一个 `value` + `onChange` 的受控输入框
- 用 `map` 渲染列表，并带上稳定 `key`
- 把两份输入的 state 放在父组件，下面直接算出全名
- 在 effect 里用 `cancelled` 丢掉过期的请求结果
