# 2. `createElement` 与递归 `render`

对应原文 **Step Zero–II**。[Build your own React](https://pomb.us/build-your-own-react/) 把这份迷你实现叫 **Didact**。这章先丢掉框架，用原生 DOM 把同一棵树画出来，再自己写 `createElement` 和第一次 `render`。

心智对应 **React ≤15**：一次递归走完整棵树，中途不能停。真实 15 还有 class、合成事件、批量更新，这一章只讲元素长什么样，以及这次递归为什么把主线程占满。术语：element 指元素对象，node 指真实 DOM。协调时怎么认 `key`，见 [09](./09-diff.md)。函数组件见 [05](./05-function-components-and-hooks.md)。

## 入门

### JSX 是一次函数调用的写法

尖括号在运行前被编译掉，页面上跑的是函数调用，返回值才是元素。

```jsx
const element = <h1 title="foo">Hello</h1>
```

### 经典运行时叫 `createElement`

17 之前默认走这一个函数，配置对象在中间，子节点跟在后面。

```js
const element = React.createElement(
  'h1',
  { title: 'foo' },
  'Hello',
)
```

### 返回值是一张普通纸条

`type` 说明这是什么，`props` 装参数和子节点，这一步不创建 DOM。

```js
{
  type: 'h1',
  props: { title: 'foo', children: 'Hello' },
}
```

### `type` 是字符串时表示宿主标签

宿主标签交给 `document.createElement` 的就是这个字符串，函数类型要等执行函数才有子元素。

| `type` | 这一章怎么处理 |
| --- | --- |
| `'h1'`、`'div'` | 建一个 DOM 元素 |
| 函数 | 留给 [05](./05-function-components-and-hooks.md) |
| 文本 | Didact 用 `'TEXT_ELEMENT'` 占位 |

### `props` 里放的是这一次的参数

属性名和 JSX 上写的名字对应，子节点也收进 `props.children`。

```js
{
  title: 'foo',
  children: 'Hello',
}
```

### `key` 和 `ref` 写在标签上

它们和普通属性一起出现在 JSX 里，运行时会被单独拿出来，用来认身份和指实例。

```jsx
<li key={item.id} ref={itemRef} title="foo" />
```

### 第一次 `render` 按纸条递归建 DOM

顺序是建节点、抄属性、处理每一个孩子、再挂到父节点上。

```js
function render(element, container) {
  const dom = document.createElement(element.type)
  // 抄 props，递归 children，再 container.appendChild(dom)
}
```

### 递归和改 DOM 绑在同一次调用里

孩子的 `render` 还没全部返回，父节点就已经准备 `appendChild`，调用栈不清空，浏览器插不进点击。

```js
// 父帧还停在「第 i 个 child」
// 子帧再进入 render
// 最外层返回之前，这一段 JS 不结束
```

## 初级

### 先手写 DOM，确认纸条和节点是两样东西

`createElement` 只产生对象，页面上的节点要等 `document.createElement` 和 `appendChild`。

```js
const node = document.createElement(element.type)
node.title = element.props.title
const text = document.createTextNode('')
text.nodeValue = element.props.children
node.appendChild(text)
container.appendChild(node)
```

### 文本单独走 `createTextNode`

教学实现把文本也收成一种元素，后面才能和标签共用同一套递归。

```js
function createTextElement(text) {
  return {
    type: 'TEXT_ELEMENT',
    props: { nodeValue: text, children: [] },
  }
}
```

### `createElement` 用剩余参数收集子节点

第三个参数开始都是孩子，字符串和数字再包成文本元素。

```js
function createElement(type, props, ...children) {
  return {
    type,
    props: {
      ...props,
      children: children.map((child) =>
        typeof child === 'object' ? child : createTextElement(child),
      ),
    },
  }
}
```

### 官方不会预先包一层文本元素

字符串和数字留在 `props.children` 里，协调时再决定要不要建成文本节点，没有孩子时也不会造空数组。

| | Didact | 官方 `createElement` |
| --- | --- | --- |
| 文本子节点 | 提前变成 `TEXT_ELEMENT` | 保持 string / number |
| 没有孩子 | `children: []` | 可以是 `undefined` |
| 目的 | 少写分支 | 少分配对象 |

### 一个孩子和多个孩子形状不同

经典运行时里，只有一个孩子时 `props.children` 就是它本身，多个孩子才是数组。

| JSX | `props.children` |
| --- | --- |
| `<div />` | `undefined` |
| `<div>Hi</div>` | `'Hi'` |
| `<div><a /><b /></div>` | `[a 元素, b 元素]` |
| `<div>{false}</div>` | `false` |

### 递归四步的顺序是固定的

先按 `type` 建节点，再抄除了 `children` 以外的属性，然后对每个孩子递归，最后 `appendChild`。

```js
function render(element, container) {
  const dom =
    element.type === 'TEXT_ELEMENT'
      ? document.createTextNode('')
      : document.createElement(element.type)
  Object.keys(element.props)
    .filter((key) => key !== 'children')
    .forEach((name) => {
      dom[name] = element.props[name]
    })
  element.props.children.forEach((child) => render(child, dom))
  container.appendChild(dom)
}
```

### 整棵树自底向上出现在文档里

孩子先挂到父 DOM 上，父 DOM 最后才挂到容器上，最外层函数返回时整棵已经在文档里。

```jsx
const element = (
  <div id="foo">
    <a>bar</a>
    <b />
  </div>
)
// div 建节点 → 递归 a → 文本挂到 a → a 挂到 div
// → 递归 b → div 挂到 container
```

### 告诉编译器用哪一个函数

教学文件用 pragma 把 `<div>` 指到自己的 `createElement`，今天的工程一般改编译选项。

```js
/** @jsx Didact.createElement */
// 今天的 tsconfig / vite： "jsx": "react-jsx"
// 产物里不再出现这条 pragma
```

## 中级

### 元素上有一个 `$$typeof` 标记

官方元素带 `REACT_ELEMENT_TYPE`，用来确认这是 React 元素，普通 JSON 伪造不了这个 Symbol。

```js
const element = {
  $$typeof: REACT_ELEMENT_TYPE,
  type,
  key,
  ref,
  props,
}
```

### `key` 从配置里提出来，不留在 `props` 里

协调靠元素自己的 `key` 字段认人，组件函数读到的参数里没有这份 key。

```js
function createElement(type, config, ...children) {
  let key = null
  const props = {}
  if (config != null && config.key !== undefined) {
    key = '' + config.key
  }
  // props 里拷贝其余字段，不拷贝 key
  return { $$typeof: REACT_ELEMENT_TYPE, type, key, props }
}
```

### 19 之前 `ref` 也从配置里提出来

函数组件那时接不到 `props.ref`，要包一层 `forwardRef`，提出来的 ref 记在元素的 `ref` 字段上。

| 时期 | `ref` 放哪 | 函数组件怎么读 |
| --- | --- | --- |
| ≤18 | 元素的 `ref` 字段 | `forwardRef` 的第二个参数 |
| **≥19** | 函数组件看 `props.ref` | 直接当普通参数 |

### `_owner` 记下是谁创建了这个元素

开发构建用它指向创建者，警告里才能说出 key 该写在哪一个组件。

```js
element._owner = ReactCurrentOwner.current
// 生产路径可以不带这份调试信息
```

### 开发环境会冻住元素

元素创建之后被冻结，后面改 `props` 会在开发构建里暴露出来。

```js
if (__DEV__) {
  Object.freeze(element)
  Object.freeze(element.props)
}
```

### 新 JSX 运行时的函数名是 `jsx` 和 `jsxs`

子节点在编译期就能数清、并且多于一个时用 `jsxs`，运行时知道 `children` 已经是数组。

```js
// 经典：React.createElement('h1', { title: 'foo' }, 'Hello')
// 一个子节点：jsx('h1', { title: 'foo', children: 'Hello' })
// 多个静态子节点：jsxs('div', { children: [a, b] })
```

### `jsxDEV` 多带源码位置

开发构建用它把文件名和行号放进元素，key 警告才能指回 JSX。

| 函数 | 何时出现在产物里 |
| --- | --- |
| `jsx` | 生产，单个子节点或运行时还要整理的 children |
| `jsxs` | 生产，编译器已经数清的多个静态子节点 |
| `jsxDEV` | 开发，多 `_owner`、source、self |

### 空节点不会变成 Fiber

`null`、`undefined`、布尔值可以出现在 `children` 里，协调时跳过，不建节点。

```jsx
<div>
  {false}
  {null}
  {count > 0 && <span>{count}</span>}
</div>
```

### 15 的两层是交替做的

调和器找出一个节点的变化，渲染器立刻碰宿主，再回到调和器处理下一个孩子。

```js
// ReactCompositeComponent：调用 render，再递归孩子
// ReactDOMComponent：createElement，再递归孩子，再插入
// 父组件的这次调用要等所有孩子返回
```

### 调用栈上的局部变量就是工作现场

循环走到第几个孩子、父 DOM 是谁，都放在这一帧里，函数不返回，外面的代码读不到这些变量。

```js
function render(element, container) {
  const dom = document.createElement(element.type)
  const children = element.props.children
  for (let i = 0; i < children.length; i++) {
    render(children[i], dom)
    // i 还停在这一帧上，点击处理函数进不了这条栈
  }
  container.appendChild(dom)
}
```

### 主线程要等最外层返回

浏览器里 JS 和布局、绘制、输入处理共用一条主线程，这段递归不结束，点击就排不上。

| 递归进行中 | 要等返回之后 |
| --- | --- |
| 调用栈停在某一层 `render` | 布局和绘制 |
| 已经 `appendChild` 的节点留在文档里 | 点击、输入、动画帧 |

### 树一深，栈也深

每一层组件一次调用，深度跟着组件嵌套走，工作现场堆在调用栈上，而不是堆上的一个可以改指的节点。

```js
// App → Page → List → Item → span
// 五层 return 之前，五帧都还在
```

## 高级

### `type` 除了字符串和函数，还有一组内置对象

协调器靠 `$$typeof` 或类型本身区分片段、上下文、懒加载和传送门，这一章的 `render` 只认字符串。

| `type` | 角色 |
| --- | --- |
| 字符串 | 宿主标签 |
| 函数 / class | 组件，要再执行或再 `render` |
| `Fragment` | 不产生 DOM，只把孩子交上去 |
| Provider / Consumer | 上下文 |
| `memo` / `lazy` / `forwardRef` | 包在组件外的一层类型 |
| Portal | 孩子渲染到别的 DOM 父节点 |

### `cloneElement` 沿用原来的 `type`

它拷贝旧元素，盖上一层新的 props，可以另给 `key` 和 `ref`。

```js
const next = React.cloneElement(element, { title: 'bar' })
// next.type === element.type
// next.props.title === 'bar'
// next.key 默认沿用 element.key
```

### `isValidElement` 看的是 `$$typeof`

普通对象即使有 `type` 和 `props`，缺少这个标记也不会被当成元素。

```js
function isValidElement(object) {
  return (
    typeof object === 'object' &&
    object !== null &&
    object.$$typeof === REACT_ELEMENT_TYPE
  )
}
```

### Fragment 自己没有宿主节点

短语法编译成 `Fragment`，多个孩子需要 key 时要写 `Fragment` 这个类型，因为短语法写不上 key。

```jsx
<React.Fragment key={item.id}>
  <dt>{item.term}</dt>
  <dd>{item.desc}</dd>
</React.Fragment>
```

### 数组孩子会被打平

`props.children` 里再套一层数组时，官方在协调前把它们展平，Didact 的 `forEach` 没有做这一步。

```jsx
<div>{[<a key="a" />, [<b key="b" />]]}</div>
// 协调看到的同级是 a 和 b
```

### `React.Children` 是读元素的工具

它遍历 `props.children` 的各种形状，不负责建 Fiber，也不负责改 DOM。

| 方法 | 做什么 |
| --- | --- |
| `map` / `forEach` | 按孩子遍历，单个孩子和数组都走 |
| `count` | 数有几个孩子 |
| `only` | 要求正好一个元素，否则抛错 |
| `toArray` | 收成数组并给隐式 key |

### `dangerouslySetInnerHTML` 占用孩子的位置

这个属性让宿主节点直接写 `innerHTML`，同一节点上再写子元素会和它冲突。

```js
{
  type: 'div',
  props: { dangerouslySetInnerHTML: { __html: '<b>hi</b>' } },
}
```

### 教学赋值和 `react-dom` 的属性配置不是同一条路

Didact 把属性名直接写到 DOM 上，官方按属性配置处理 `className`、`style`、事件名。

| 属性 | Didact 这一章 | `react-dom` |
| --- | --- | --- |
| `className` | 赋到节点上 | 写成 DOM 的 `class` |
| `style` | 整个对象赋上去 | 按字段写 CSS |
| `onClick` | 若直接赋值，只是一个函数属性 | 走事件系统，见 [04](./04-commit-and-reconciliation.md) |

### 15 的 `shouldComponentUpdate` 只能少走一棵子树

返回 false 时这棵子树不再递归进去，其余兄弟和祖先的这次递归仍然要在同一次调用里走完。

```js
if (shouldUpdate) {
  // 仍然是同步递归进孩子
  this._reconcileChildren(nextElement)
}
```

### 同一事件里的多次更新收成一次递归

15 用事务把这一次事件里的 `setState` 收成一次从根开始的递归，递归开始之后仍然要走完才把主线程还回去。队列本身见 [10](./10-state-update.md)。

```js
// 事件里 setState、setState
// 事务结束时 flush 一次
// flush 内部仍是 mount / update 的同步递归
```

### 停不下来是因为现场在栈上，而且宿主已经被动过

要把「做到第 i 个孩子」留下来，就得把现场从调用栈搬到堆上的节点；已经 `appendChild` 的半截还得从这次递归里挪走。下一章做第一件事，见 [03](./03-concurrent-and-fibers.md)。

| 障碍 | 结果 |
| --- | --- |
| 局部变量在未返回的帧上 | 外面无法从「第 i 个孩子」接着做 |
| 递归过程中已经改 DOM | 即使硬停，屏幕上也是半截树 |
| 主线程被这一段占住 | 点击要等最外层 `render` 返回 |

## 看完你应该能

- 把一段 JSX 说成 `createElement` 或 `jsx` / `jsxs` 调用，并写出元素上的 `type`、`props`、`key`、`ref`。
- 用手写 DOM 的四步复述第一次渲染：建节点、抄属性、递归子节点、`appendChild`。
- 说明元素是普通对象，DOM 是 `render` 造出来的另一样东西。
- 说出同步递归为什么会占住主线程：现场在调用栈上，15 还边走边改宿主。
- 区分一个孩子、多个孩子、`null` / 布尔这些 `children` 形状，以及 `$$typeof` 是用来认元素的。
