# 2. 核心思想与 JSX

**版本基线：** JSX、组件、props 从一开始就有。函数组件 **≥0.14**。带 state 的函数组件要 **≥16.8**。Fiber **≥16.0（2017-09）**。新 JSX 运行时 **≥17**。

React 是描述界面的库，不是带路由和请求的整套框架。那些在第 9 章。

## 入门

你要做的事：数据是这样时，界面就长那样。数据变了，组件函数再跑一遍，React 去改 DOM。你不用自己 `querySelector` 再改文字。

同一组 props 和 state，画出来应该一样。发请求、改 `document.title` 放到后面的 effect。别在函数体里随便做。

数据用 props 往下传。子组件要改它，就调用父组件传来的函数。这叫单向数据流。

```tsx
function Hello({ name }: { name: string }) {
  return <p>你好，{name}</p>;
}
```

写成 `<Hello name="Ada" />` 时，页面上是「你好，Ada」。

组件名必须大写开头。写成 `hello`，React 会把它当成 HTML 标签。

可以先不管：Fiber、`key` 的调和细节、`memo`、Strict Mode 为什么让 effect 跑两遍。

## 初级

每天写 JSX，记住它是 JavaScript 表达式，不是 HTML 字符串。

```tsx
function SaveButton({ busy, onSave }: { busy: boolean; onSave: () => void }) {
  return (
    <button type="button" className="ok" disabled={busy} onClick={onSave}>
      {busy ? '保存中' : '保存'}
    </button>
  );
}
```

`busy` 为真时，按钮灰掉，文字是「保存中」。点下去会调用 `onSave`。

属性用小驼峰：`className`、`htmlFor`、`onClick`。样式是对象：`style={{ marginTop: 8 }}`，数字一般按像素。

```tsx
function Panel({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
```

`<Panel title="简介"><p>正文</p></Panel>` 会画出标题和那段正文。`children` 就是标签中间的内容，也是一个 prop。

```tsx
function Notice({ count }: { count: number }) {
  return count > 0 ? <p>{count} 条</p> : <p>没有通知</p>;
}
```

`count` 是 0 时，页面上是「没有通知」，不会冒出一个数字 0。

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

页面上是两个 span，外面没有多包一层 div。`<>` 是 **≥16.2** 的 Fragment。**≥16.0** 的长写法是 `<React.Fragment>`。短写法不能加 `key`。

最常见的错：`{count && <List />}`。`count` 为 0 时，`0 && …` 的结果是 `0`，React 会把 0 画出来。空与不空用三元，或写成 `count > 0 && <List />`。

`{}` 里的 `false`、`null`、`undefined`、`true` 不会画出来。`0` 会。

## 中级

拼一页时，先写一个接收数据的父组件。它决定登录与否、有没有空状态，再把一块块交给子组件。

```tsx
function Home({ user, notices }: { user: { name: string } | null; notices: { id: string; title: string }[] }) {
  if (!user) return <p>请先登录</p>;
  return (
    <section>
      <h1>{user.name}</h1>
      {notices.length === 0
        ? <p>没有通知</p>
        : notices.map((n) => <p key={n.id}>{n.title}</p>)}
    </section>
  );
}
```

没登录只看到「请先登录」。登录后标题是名字。没有通知就显示空状态，有通知就逐条列出。`key` 用每条自己的 `id`。

什么时候用：这一块有自己的标题、数据和「没有内容」时的样子。列表会插入、删除、排序时，`key` 必须稳定。用下标的话，某一行的输入会串到另一行。

什么时候别用：把每个单词都拆成组件，读的时候要跳很多层。props 在子组件里只读，不要改它。只有一个子节点时，`children` 不是数组。

默认值写在参数上：`function Avatar({ size = 40 }: { size?: number })`。**≥19** 更推荐这样，少用函数组件的 `defaultProps`。

要往下传剩余属性时：`<button type="button" {...rest} />`。写在后面的同名属性会盖住前面的。

## 高级

有两件事后才会在意。现在写得出界面，就可以先不深究。

换一块 UI、又想清空它里面的 state 时，改 `key`：

```tsx
function Tabs({ tab }: { tab: string }) {
  return <Editor key={tab} />;
}
```

`tab` 一变，Editor 里没提交的输入会被清掉。React 拆掉旧实例，再挂一个新的。effect 也会重跑。

`key` 只需要在同一层兄弟里稳定、唯一。不要用会变的下标，除非列表只追加、不重排。用下标时，排序会让某一行的输入串到另一行。

第二件是渲染被拆开以后的行为。一次更新大致是：某处 `setState` 或父组件重渲染；组件函数再跑，得到新元素树；React 在同一层按 `type` 和 `key` 比较；提交时改 DOM，并处理 ref 和 effect。

**15** 这一趟必须跑完。**16.0 Fiber** 起可以拆成小段。**18** 可以丢掉没画完的渲染，先处理点击。源码在 [react-source](../react-source/README.md)，现在不读也行。

元素是描述，大概是 `{ type, props, key, ref }`。`type` 是 `'div'` 时对应 DOM。`type` 是函数时，React 调用它。函数组件没有一直活着的 `this`，state 在 Hook 上。

开发时若包了 `StrictMode`（**≥16.3**，**18+** 加了这次检查），React 会故意挂载、卸掉、再挂载，用来暴露没写清理的 effect。

```tsx
<StrictMode>
  <App />
</StrictMode>
```

开发时，App 里的 effect 会先跑、清掉、再跑一遍。生产包不会这么做。本仓库用 Vite，开发时看到 effect 跑两遍是预期。现在不必为了它改业务逻辑。

JSX 编译也分两段。经典配置 `"jsx": "react"` 会变成 `React.createElement`，文件里要能访问 `React`。**≥17** 的 `"jsx": "react-jsx"` 从 `react/jsx-runtime` 引入。本仓库 `packages/ts-config` 用的是后者，所以可以不写 `import React from 'react'`。真正用到的 Hook 仍要自己 import。

别在渲染过程里 `document.querySelector` 去改 DOM。要读节点，用 ref，放在 effect 里。

## 看完你应该能

- 写一个大写开头的函数组件，用 props 显示文字
- 写出带 `className`、三元表达式和 `children` 的 JSX
- 用 `count > 0 ? … : …` 避开页面上多余的 0
- 给列表项加上稳定的 `key`，而不是下标
- 用 `key={tab}` 让一块子界面连同内部输入一起重置
