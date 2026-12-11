# 3. 可中断循环与 Fiber

对应原文 **Step III–IV**。上一章的 `render` 一旦递归进去，就要走到叶子才返回。这一章把那次递归改成「每次只做一个很小的工作单元，做完可以把主线程还给浏览器」。

真实世界：**Fiber 数据结构和可中断循环是 16.0 引入的**。对外可用的并发 API（`createRoot`、`startTransition`）是 **18.0**。Didact 用 `requestIdleCallback` 演示「可以让出」。官方很早就不走这个 API，文末对照。

## 入门

把递归想成一口气爬完整栋楼，爬到顶之前不能接电话。Fiber 是贴在每一层楼梯上的便签：这一层做完，便签上写着下一层是谁。电话来了，你把「当前便签」留下，去接电话，回来从那张便签接着爬。

问题是：调用栈在返回之前，外面的代码插不进来。便签放在堆上，暂停时只要记住 `nextUnitOfWork` 指向哪一张。

最小循环：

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

`requestIdleCallback` 可以想成「浏览器觉得闲了再叫你」，并带一个 `deadline`。Pombo 原文已经写明：React 不用它了，改用独立的 `scheduler` 包，概念相同。16/17 稳定版更接近「有活就一口气做完」的 `while (nextUnitOfWork)`。并发循环要到 18 才成为默认路径。

## 初级

**第 1 步，每个元素配一个工作单元。** `render` 只创建 root fiber，把它设成 `nextUnitOfWork`。真正干活在 `performUnitOfWork`。每个 fiber 做三件事：准备 DOM、为 children 创建 fiber、返回下一个要处理的 fiber。

```js
function render(element, container) {
  nextUnitOfWork = {
    dom: container,
    props: { children: [element] },
  }
}
```

为了找下一个节点，fiber 上有三条指针：

| Didact | 真实源码 | 含义 |
| --- | --- | --- |
| `child` | `child` | 第一个子 fiber |
| `sibling` | `sibling` | 下一个兄弟 |
| `parent` | **`return`** | 父节点 |

官方把父指针叫 `return`。[卡颂的解释](https://react.iamkasong.com/process/fiber.html) 是：子节点做完 `completeWork` 之后，要返回的下一个节点就是父节点。这是在模拟调用栈的 return。

**第 2 步，记住 Fiber 的三层含义。** 读 `ReactFiber.js` 时按这三类看，字段就不会堆成一团：

| 含义 | 是什么 | 典型字段 |
| --- | --- | --- |
| **架构** | 16 的调和器叫 Fiber，相对 15 的 stack | `return` / `child` / `sibling` |
| **静态数据结构** | 每个节点对应一个元素 | `tag`、`key`、`type`、`stateNode`（DOM） |
| **动态工作单元** | 这一次更新要干什么 | `memoizedState`、`flags`（旧名 `effectTag`）、`lanes` |

另外还有 `alternate`：指向另一棵树上的自己。可中断更新像把中间状态留下，浏览器要时间就让出，回来接着干。JS 没有纤程，React 用链表把栈帧搬到堆上。Generator 也能暂停，官方调和器没有用 Generator 实现 work loop。

**第 3 步，按深度优先找下一个。** 有 `child` 就去 child。没有 child、有 `sibling` 就去兄弟。都没有就回到 parent，找 parent 的 sibling。一路回到 root 且 root 也没有 sibling，这一轮的单元就做完了。

```jsx
// div 做完去 h1，h1 做完去 p
// p 没有 child，去 sibling a
// a 做完，回到 h1，h1 没有 sibling，回到 div，去 h2
<div>
  <h1>
    <p />
    <a />
  </h1>
  <h2 />
</div>
```

**第 4 步，先只管挂载的 `performUnitOfWork`。** 第一个 child 挂在 `fiber.child` 上，其余用 `sibling` 串起来。返回值就是循环的下一步。DOM 先记在 `fiber.dom`（真实 host 组件用 `stateNode`）。这一步里如果立刻 `appendChild`，下一章会把问题暴露出来。

```js
if (fiber.child) return fiber.child
let nextFiber = fiber
while (nextFiber) {
  if (nextFiber.sibling) return nextFiber.sibling
  nextFiber = nextFiber.parent
}
```

建子节点时，第一个挂在 `child` 上，后面的挂在前一个的 `sibling` 上。DOM 先放在 `fiber.dom`。真实 host 组件把这个字段叫 `stateNode`。

```js
if (index === 0) fiber.child = newFiber
else prevSibling.sibling = newFiber
prevSibling = newFiber
```

创建 DOM 本身很直白：文本走 `createTextNode`，标签走 `document.createElement`，再把 `children` 以外的 props 抄上去。这一章先允许在 `performUnitOfWork` 里 `appendChild`。下一章会把这次挂载挪走，因为循环可能在树走完之前停下来。

**最容易记混：** 16 有了 Fiber 和这种循环，不等于 16 的 `ReactDOM.render` 会切片。结构从 16 就在。默认按时间片让出，要到 18。另一处名字：教学代码写 `parent`，源码字段是 `return`。

## 中级

你写的组件树，就是这条深度优先路线。一次渲染里，调度器反复问「下一个单元是谁」。Fiber 是工作单元；你在页面上看到的标签，是 host fiber 的 `stateNode`。函数组件自己没有 DOM，它的 fiber 仍然占一个单元，用来执行函数、再给子节点建 fiber。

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

`Page` 的 fiber 做完，下一个是 `div`，然后 `h1`，再 `h2`。若循环在 `h1` 之后让出，而每个单元都已经 `appendChild`，用户会看见只有标题、没有副标题的半截页面。这就是本章留下的问题：计算和改 DOM 还粘在一起。`setState` 以后也是重新把根设成 `nextUnitOfWork`，沿同一套 child / sibling / return 再走一遍。diff 决定哪些单元可以复用，那是下一章的事。

你感觉「大列表一渲染，输入框就卡住」，对上的就是这条循环太久不让出。16/17 的稳定入口经常把 while 跑完。18 的并发循环才会在 `shouldYield` 为真时停下来，把 `workInProgress` 留在当前这张便签上，下一片时间再继续。

`setState` 在这一章还没有队列。教学上它做的事就是把根重新放进 `nextUnitOfWork`。调度器以后再调用 `workLoop`。diff 决定哪些子 fiber 可以沿用旧的 DOM，那是 [04](./04-commit-and-reconciliation.md)。你现在只要能指出：现象发生在「走到哪个 fiber」，数据还在 fiber 上，页面上的半截来自过早的 `appendChild`。

## 高级

两件现在可以先放过的细节。记不住也能写页面。你只要知道工作可以按节点暂停，暂停点是 `nextUnitOfWork`。

第一，让出主线程的实现。Didact 看 `deadline.timeRemaining() < 1`。官方在 `packages/scheduler` 里用 `MessageChannel.postMessage` 续跑（没有再退回 `setTimeout`）。默认时间片 `frameYieldMs` 大约 5ms，一帧 16.67ms 里留出布局和绘制。`requestIdleCallback` 在页面忙时可能一直不回调，后台标签页还会变得极慢。源码里对应 `workLoopConcurrent` / `workLoopSync`，是否让出看调度器的 `shouldYield`。过期或必须同步的更新走 sync，中间不让出。

第二，官方把 Didact 塞在一个函数里的活拆开了。`performUnitOfWork` 先 `beginWork`（向下调和），没有子节点再 `completeWork`（向上创建 host 实例）。`tag` 用数字区分函数组件、class、原生 DOM、Fragment，避免每次都 `typeof type === 'function'`。

读 18/19 的节点时，教学字段会摊成更多名字。先认这几组就够，其余等 [06](./06-map-to-real-source.md)：

```js
const fiber = {
  tag, type, key,
  child, sibling, return, // return 就是 parent
  pendingProps, memoizedProps,
  memoizedState, // hooks 链表头
  stateNode, // Didact 的 dom
  flags, alternate, lanes,
}
```

`lanes` 和 `childLanes` 是优先级，这一章的循环还用不到。现在记不住这些字段也能写页面。你只要能说出：暂停点是下一个 fiber，三条指针决定它是谁。

## 看完你应该能

- 用「便签 / 下一个单元」解释为什么 Fiber 能在中途停，递归调用栈不行。
- 对着一棵小 JSX 说出遍历顺序：先 child，再 sibling，最后 return 到父节点。
- 分清 Fiber 的三层：架构上的链表、元素的静态数据、这一次更新的工作。
- 说明 16 带来了结构和循环，默认时间片要到 18 的并发入口。
- 指出现在每个单元都改 DOM，所以中途让出会看到半截界面。
