# 3. 可中断循环与 Fiber

对应原文 **Step III–IV**。上一章的 `render` 一旦递归进去，就要走到叶子才返回。这一章把那次递归改成「每次只做一个 Fiber，做完可以把主线程还给浏览器」。

真实世界：**Fiber 数据结构和可中断循环是 16.0 引入的**。对外可用的并发 API（`createRoot`、`startTransition`）是 **18.0**。Didact 用 `requestIdleCallback` 演示「可以让出」。官方主路径用 `scheduler` 包。双缓冲和 commit 见 [04](./04-commit-and-reconciliation.md)。Lane 见 [07](./07-react-18-source.md)。

## 入门

### 递归把「下一层是谁」留在调用栈里

父函数不返回，循环变量就还停在那一帧，外面的点击进不来。

```js
function render(element, container) {
  element.props.children.forEach((child) => render(child, dom))
}
```

### Fiber 把这一帧搬到堆上的一个对象

节点用指针写明第一个孩子、下一个兄弟和父节点，暂停时只要记住当前指着谁。

```js
const fiber = {
  child: null,
  sibling: null,
  return: null,
}
```

### 循环每次只处理一个节点

`nextUnitOfWork` 指向当前便签，做完把它改成下一个节点，时间不够就退出循环。

```js
function workLoop(deadline) {
  let shouldYield = false
  while (nextUnitOfWork && !shouldYield) {
    nextUnitOfWork = performUnitOfWork(nextUnitOfWork)
    shouldYield = deadline.timeRemaining() < 1
  }
  requestIdleCallback(workLoop)
}
```

### `requestIdleCallback` 只负责演示「可以让出」

它表示浏览器觉得闲了再叫你，并带一个 `deadline`。官方用独立的 `scheduler` 包做同一件事。

| | Didact | 官方主路径 |
| --- | --- | --- |
| 何时再进来 | `requestIdleCallback` | `scheduler` 包 |
| 16/17 常见入口 | 教学循环会问剩余时间 | 更接近一口气做完的 `while` |
| 默认按时间片让出 | 演示里就有 | **18** 的并发入口 |

### 三条指针决定下一个是谁

有孩子就去孩子，没有就去兄弟，再没有就回到父节点找父节点的兄弟。

| Didact | 真实源码 | 含义 |
| --- | --- | --- |
| `child` | `child` | 第一个子 fiber |
| `sibling` | `sibling` | 下一个兄弟 |
| `parent` | **`return`** | 父节点 |

### 父指针叫 `return`，是在模拟调用栈返回

子树做完 `completeWork` 之后，下一个要回去的节点就是父节点。

```js
// 递：进入 child
// 归：没有 child、没有 sibling，就 return 到父节点
```

## 初级

### `render` 这一章只创建根上的工作单元

真正建子节点发生在后面的 `performUnitOfWork`，根上的 `props.children` 放着整棵元素。

```js
function render(element, container) {
  nextUnitOfWork = {
    dom: container,
    props: { children: [element] },
  }
}
```

### 每个单元做三件小事

准备这一节点的 DOM，为它的 children 创建 fiber，再返回下一个要处理的 fiber。

| 步骤 | 结果 |
| --- | --- |
| 准备 DOM | 先记在 `fiber.dom`，真实宿主字段叫 `stateNode` |
| 建子 fiber | 第一个放 `child`，其余用 `sibling` 串起来 |
| 返回下一个 | 循环把它写成新的 `nextUnitOfWork` |

### 深度优先的找法就这一段

走到没有孩子也没有兄弟时，沿着父指针往上，直到根也没有兄弟。

```jsx
// div → h1 → p → a → h2
<div>
  <h1>
    <p />
    <a />
  </h1>
  <h2 />
</div>
```

```js
if (fiber.child) return fiber.child
let nextFiber = fiber
while (nextFiber) {
  if (nextFiber.sibling) return nextFiber.sibling
  nextFiber = nextFiber.parent
}
```

### 子节点按顺序串成链表

下标 0 挂在 `fiber.child` 上，后面的挂在前一个的 `sibling` 上。

```js
if (index === 0) fiber.child = newFiber
else prevSibling.sibling = newFiber
prevSibling = newFiber
```

### Fiber 同时是三样东西

读 `ReactFiber.js` 时按架构、静态数据、这一次的工作来分，字段就不会堆成一团。

| 含义 | 是什么 | 典型字段 |
| --- | --- | --- |
| **架构** | 16 的调和器，相对 15 的 stack | `return` / `child` / `sibling` |
| **静态数据** | 这个节点对应哪个元素 | `tag`、`key`、`type`、`stateNode` |
| **动态工作** | 这一次更新要干什么 | `memoizedState`、`flags`、`lanes` |

### `alternate` 指向另一棵树上的自己

同一逻辑节点有两份对象，一份对屏幕，一份对这一轮正在算的树，交换规则见 [04](./04-commit-and-reconciliation.md)。

```js
fiber.alternate = otherFiber
otherFiber.alternate = fiber
```

### JavaScript 没有纤程，链表就是栈帧

官方没有用 Generator 实现 work loop，因为要暂停的是整棵树的遍历，而不是某一个函数内部的 `yield`。

| 做法 | 暂停时留下什么 |
| --- | --- |
| Generator | 一个函数自己的中间状态 |
| Fiber 链表 | 当前节点，外加 `child` / `sibling` / `return` |
| 调用栈 | 要等所有帧返回，留不下「下一个节点」 |

### 这一章若立刻 `appendChild`，让出就会露出半截

DOM 先放在节点上，挂到文档里要等整轮算完，否则停在 `h1` 和 `h2` 之间时用户看得到半棵树。

```js
// performUnitOfWork 里如果 appendChild
// shouldYield 为真时，文档上已经有前半棵
```

## 中级

### 你写的组件树就是这条深度优先路线

函数组件自己可以没有 DOM，它的 fiber 仍占一个单元，用来执行函数、再给子节点建 fiber。

```jsx
function Page() {
  return (
    <div>
      <h1>标题</h1>
      <h2>副标题</h2>
    </div>
  )
}
```

| 顺序 | 节点 |
| --- | --- |
| 1 | `Page` 的 fiber |
| 2 | `div` |
| 3 | `h1` |
| 4 | `h2` |
| 5 | 回到 `div`，再回到 `Page` |

### 让出点在两个单元之间

循环在进入下一个 `performUnitOfWork` 之前看时间，一个单元一旦开始，就要把它做完。

```js
while (nextUnitOfWork && !shouldYield) {
  nextUnitOfWork = performUnitOfWork(nextUnitOfWork)
  shouldYield = deadline.timeRemaining() < 1
}
```

### 很大的一个组件函数仍然会占满一片时间

`beginWork` 调用你的函数时不再回头看 `shouldYield`，函数自己跑了很久，这一片就会超过大约 5ms。

| 能切开的 | 切不开的 |
| --- | --- |
| 兄弟 fiber 之间 | 同一次函数执行的内部 |
| 父节点和子节点之间 | 一个超大 `render` 里的纯计算 |

### 宿主实例放在 `stateNode`

Didact 写 `fiber.dom`。官方只有宿主节点把 DOM 放在 `stateNode`，函数组件这份是空的。

```js
hostFiber.stateNode = document.createElement(hostFiber.type)
functionFiber.stateNode // 函数组件没有 DOM
```

### `tag` 用数字区分种类

这样循环里不用每次 `typeof type === 'function'`，函数组件、class、宿主、Fragment 各有一个 tag。

| tag 角色 | 这一单元做什么 |
| --- | --- |
| 函数组件 | 执行函数，孩子来自返回值 |
| class | 走实例和 `render` |
| 宿主 | 准备或复用 DOM |
| Fragment | 只连接孩子，自己没有 DOM |
| 根 | `props.children` 是整棵要渲染的元素 |

### `pendingProps` 是这一轮拿来算的 props

元素上的 props 先写到这里，这一轮算完再抄进 `memoizedProps`，上一轮已经提交的值留在 current 那份上。

```js
workInProgress.pendingProps = nextElement.props
// 这一轮结束：
workInProgress.memoizedProps = workInProgress.pendingProps
```

### `memoizedState` 和 `updateQueue` 只是节点上的槽

函数组件的 hooks 链表头放在 `memoizedState`，待处理更新放在 `updateQueue` 或 hook 自己的队列里，算法见 [05](./05-function-components-and-hooks.md) 和 [10](./10-state-update.md)。

| 字段 | 这一章要记住的 |
| --- | --- |
| `memoizedState` | 这个 fiber 记住的状态，函数组件上是 hook 链表头 |
| `updateQueue` | 这个 fiber 还没算完的更新 |
| `flags` | 这一轮打算对宿主或 effect 做什么 |
| `lanes` | 这个节点上还挂着哪些优先级 |

### 向下和向上在官方被拆开

`performUnitOfWork` 先 `beginWork`，没有子节点再走 `completeWork`。Didact 把创建 DOM 放在向下的阶段，官方多在向上时创建宿主。

```js
function performUnitOfWork(unitOfWork) {
  const next = beginWork(current, unitOfWork, renderLanes)
  if (next === null) completeUnitOfWork(unitOfWork)
  else workInProgress = next
}
```

## 高级

### 节点上和「这是谁」有关的字段

`elementType` 记下元素上写的类型，用来和下一轮元素对身份；`type` 是真正拿来执行或创建实例的那个。

| 字段 | 存什么 |
| --- | --- |
| `tag` | 种类的数字 |
| `key` | 同级里的身份，可以是 `null` |
| `elementType` | 元素上的 `type` |
| `type` | 解析之后用来渲染的类型 |
| `index` | 在兄弟里的位置，列表移动时会用到 |

### 节点上和树有关的字段

`index` 配合同级链表，`ref` 指向要在 commit 里填写的那份引用。

```js
const fiber = {
  return: parentFiber,
  child: firstChild,
  sibling: nextSibling,
  index: 0,
  ref: null,
}
```

### 节点上和这一轮工作有关的字段

`flags` 是这一节点自己的标记，`subtreeFlags` 是子树里有没有标记，`deletions` 收集要删的子 fiber。

| 字段 | 存什么 |
| --- | --- |
| `pendingProps` / `memoizedProps` | 这一轮的 props / 上一轮算完的 props |
| `memoizedState` | 状态或 hook 链表头 |
| `updateQueue` | 更新队列或 effect 队列 |
| `dependencies` | 这个节点依赖的 context |
| `flags` / `subtreeFlags` | 自己的标记 / 子树冒泡上来的标记 |
| `deletions` | 要删除的子 fiber |
| `lanes` / `childLanes` | 自己的优先级 / 子树里还挂着的优先级 |
| `alternate` | 另一棵树上的配对节点 |

### `mode` 记下这棵子树允许哪些行为

并发根上的节点会带上并发模式，Strict Mode 还会带上和 effect 有关的模式位，根的种类见 [07](./07-react-18-source.md)。

| mode | 表示 |
| --- | --- |
| 并发模式 | 这棵子树可以走可让出的循环 |
| 严格 effect | 开发环境用来把 effect 多走一遍 |
| 无模式 | 不启用这些额外行为 |

### 开发字段不参与提交

`_debugOwner` 一类字段只在开发构建里帮助警告和 DevTools 找到是谁渲染了这个节点。

```js
fiber._debugOwner = currentlyRenderingFiber
// 生产构建可以没有这些字段
```

### 官方的让出看 `shouldYield`

`workLoopConcurrent` 在每个单元之间问调度器，`workLoopSync` 不问，过期或必须同步的更新走 sync。

```js
function workLoopConcurrent() {
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress)
  }
}
```

| 循环 | 何时使用 |
| --- | --- |
| `workLoopSync` | 同步优先级，或已经过期、必须做完的这一趟 |
| `workLoopConcurrent` | 并发根上还可以让出的这一趟 |

### 时间片到了就把当前 fiber 留在模块变量里

`workInProgress` 仍指向下一个还没做的节点，调度器以后再调用同一个回调，循环从它接着走。

```js
// shouldYield() 为真
// workInProgress 停在 h2
// 回调返回，主线程去处理点击
// 下一次从 h2 进入 performUnitOfWork
```

### 更高优先级到来时，这一轮草稿纸作废

当前 `workInProgress` 整棵丢掉，从根按新的优先级再走，屏幕上的 current 树不动。怎么挑选优先级见 [07](./07-react-18-source.md)。

| 发生的事 | 留下的 |
| --- | --- |
| 低优先级算到一半 | WIP 丢掉 |
| 点击先做完并 commit | current 换成点击的结果 |
| 低优先级的更新对象 | 还在队列里，稍后重算 |

### 调和器通过宿主配置碰 DOM

`react-reconciler` 不直接写 `document`，创建、插入、改属性都调用渲染器注入的那组函数，浏览器里由 `react-dom` 提供。

| 配置里的一类操作 | 浏览器渲染器 |
| --- | --- |
| 创建实例 | `document.createElement` / `createTextNode` |
| 插入、移动、删除 | DOM 的 append、insert、remove |
| 写属性 | 按 DOM 属性配置 |

### 恢复时不靠调用栈，靠根上记下的指针

中断之后栈是空的，下一片时间只读取还没做完的那个 fiber，沿着它的 `child` 或 `completeWork` 的归路继续。

```js
// 模块级：workInProgress
// 根上：这一轮的 FiberRoot、renderLanes
// 节点上：child / sibling / return 已经在上一片写好
```

## 看完你应该能

- 用「下一个单元在堆上」解释为什么 Fiber 能在中途停，递归调用栈不行。
- 对着一棵小 JSX 说出遍历顺序：先 child，再 sibling，最后 return 到父节点。
- 分清 Fiber 的三层：架构上的链表、元素的静态数据、这一次更新的工作。
- 指出 `stateNode`、`pendingProps`、`memoizedProps`、`memoizedState`、`updateQueue`、`flags`、`lanes`、`alternate` 各存什么。
- 说明让出发生在两个单元之间，一个特别大的组件函数仍会占满当前这片时间。
- 说明 16 带来了结构和循环，默认时间片要到 18 的并发入口。
