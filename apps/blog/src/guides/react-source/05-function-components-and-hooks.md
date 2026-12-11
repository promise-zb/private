# 5. 函数组件与 `useState`

对应原文 **Step VII–VIII**，也就是 **React 16.8** 那一层：函数也可以有状态。状态不在 class 实例上，而在 fiber 上的 hooks 列表。

## 入门

函数组件像一位不带抽屉的店员。他只负责报出下一层要摆什么（return 的元素）。钱和账本不能放在他口袋里，因为函数一返回，局部变量就没了。账本改挂在他工位的挂钩上，挂钩就是这个函数对应的 fiber。

他每次上班，按固定顺序摸挂钩：第一次摸到的是第一个 `useState`，第二次是第二个。顺序乱了，就会把别人的账算到自己头上。

```jsx
function App(props) {
  return <h1>Hi {props.name}</h1>
}
// type 是 App 这个函数，不是字符串 'h1'
```

和 `div` 相比，差两点：这个 fiber 没有 DOM；children 不是 `props.children`，而是把函数执行一遍的返回值。编译之后，`type` 就是函数本身：

```js
const element = Didact.createElement(App, { name: 'foo' })
// element.type === App
// 执行 App({ name: 'foo' }) 才得到 h1 那张元素
```

`performUnitOfWork` 先看 type，再决定走哪条路。调和函数不用改，变的只是 children 从哪来：

```js
const isFunctionComponent = fiber.type instanceof Function
if (isFunctionComponent) updateFunctionComponent(fiber)
else updateHostComponent(fiber)
```

## 初级

**第 1 步，按 type 分成两条路。** 函数走 `updateFunctionComponent`，host 走 `updateHostComponent`。调和算法不用改，变的只是 children 从哪来。

```js
function updateFunctionComponent(fiber) {
  const children = [fiber.type(fiber.props)]
  reconcileChildren(fiber, children)
}

function updateHostComponent(fiber) {
  if (!fiber.dom) fiber.dom = createDom(fiber)
  reconcileChildren(fiber, fiber.props.children)
}
```

`fiber.type(fiber.props)` 就是你写的函数。官方在 `ReactFiberBeginWork.js` 里按 `fiber.tag` 分支，函数名和 Didact 对齐。在函数组件里打断点，调用栈里仍能看到 `performUnitOfWork` → `updateFunctionComponent`。

**第 2 步，commit 时父节点可能没有 DOM。** 函数组件夹在中间，`fiber.parent.dom` 可能是空的。插入和删除都要向上找到最近的、有 DOM 的 fiber。删除时如果自己没有 DOM，就继续向下找真正的 host。

```js
let domParentFiber = fiber.parent
while (!domParentFiber.dom) {
  domParentFiber = domParentFiber.parent
}
const domParent = domParentFiber.dom
```

官方找 host 父节点会用一类辅助函数；删除还要处理 Fragment、Portal 等更多 tag。教学版先把「向上找到有 DOM 的父节点」说清。

**第 3 步，`useState` 挂在当前 fiber 上。** 调用前先记下「现在是哪个 fiber、第几个 hook」。首次没有旧挂钩，state 用初始值。点击时 `setState` 不改当前 state，只把 action 推进队列，再排一次从根开始的工作。

```js
function updateFunctionComponent(fiber) {
  wipFiber = fiber
  hookIndex = 0
  wipFiber.hooks = []
  const children = [fiber.type(fiber.props)]
  reconcileChildren(fiber, children)
}
```

```js
const oldHook = wipFiber.alternate && wipFiber.alternate.hooks && wipFiber.alternate.hooks[hookIndex]
const hook = { state: oldHook ? oldHook.state : initial, queue: [] }
const actions = oldHook ? oldHook.queue : []
actions.forEach((action) => {
  hook.state = action(hook.state)
})
```

```js
const setState = (action) => {
  hook.queue.push(action)
  wipRoot = { dom: currentRoot.dom, props: currentRoot.props, alternate: currentRoot }
  nextUnitOfWork = wipRoot
  deletions = []
}
wipFiber.hooks.push(hook)
hookIndex++
return [hook.state, setState]
```

按时间读：首次 render，没有 `alternate.hooks`，队列是空的。点击只入队并安排新的 `wipRoot`。下一次 `updateFunctionComponent` 用旧 hook 的 queue 算出新 state，再返回给组件。这就是「更新要等下一次渲染才看得见」的迷你版。

**第 4 步，对上号靠的是顺序。** `hookIndex` 每次 render 从 0 数起。两次 render 的调用次数必须一样。`if` 里多一次 `useState`，后面的 state 会安到错误的挂钩上。规则来自实现。

官方不用数组，用链表：`fiber.memoizedState` 指向第一个 hook，每个 hook 的 `next` 指向下一个。Didact 用数组更好读，语义相同。源码在 `ReactFiberHooks.js` 的 `updateWorkInProgressHook`。

**最容易记混：** `setState` 的下一行还是旧值。action 进了队列，要等下一次执行函数组件时才 fold 进 state。另一处：函数组件的 fiber 没有 `dom`，别在它身上找页面节点。

## 中级

计数器把调度、Fiber、下次渲染连在一起。diff 仍是上一章的 `reconcileChildren`：`h1` 的 type 没变，就复用 DOM，commit 时改文本。

```jsx
function Counter() {
  const [state, setState] = Didact.useState(1)
  return <h1 onClick={() => setState((c) => c + 1)}>Count: {state}</h1>
}
```

你点击标题时，发生的是这些事。`onClick` 调用的 `setState` 属于当前这次 render 里创建的那个 hook。它把 `(c) => c + 1` 推进队列，然后做一个新的 `wipRoot`，`alternate` 指向现在屏幕上的 `currentRoot`，`nextUnitOfWork` 从根开始。调度循环以后才进入 `updateFunctionComponent`：`hookIndex` 回到 0，从 alternate 上取出旧 hook，把队列里的函数应用到 state 上，函数返回新的 `<h1>`。调和发现 type 还是 `h1`，标更新。commit 找到有 DOM 的父节点，改文字。

`Didact` 导出的是 `{ createElement, render, useState }`。组件里拿到的 `setState` 来自正在执行的那个 fiber，所以每个 `Counter` 实例的数字互不影响。两个计数器是两根 fiber，各自有自己的 `hooks` 数组。点击左边不会把 action 推进右边的队列。

你在一次点击里写两次 `setState`，Didact 会排两次从根开始的工作，因为每次入队都改写 `wipRoot` 和 `nextUnitOfWork`。官方会把它们收成一次，那是 Lane 和批处理的事，见 [10](./10-state-update.md)。两边相同的部分是：队列先攒着，下次 render 再算。屏幕上的数字变化仍要等 `h1` 的 `UPDATE` 走到 commit。

删除也要跟着「没有 DOM」走。函数组件自己 `removeChild` 不了，得沿着 child 找到真正的 host：

```js
function commitDeletion(fiber, domParent) {
  if (fiber.dom) domParent.removeChild(fiber.dom)
  else commitDeletion(fiber.child, domParent)
}
```

## 高级

读官方 Hooks 时再看两件事。现在记不住也能写页面。你遵守「每次 render 调用同一批 Hook、不要在条件里增减」就够用。

第一，dispatcher。`renderWithHooks` 先选一份函数表，你写的 `useState` 实际是 `ReactCurrentDispatcher.current.useState`。

| 时机 | dispatcher | 实际函数 |
| --- | --- | --- |
| 还没有 current 或还没有 hooks | `HooksDispatcherOnMount` | `mountState` / `mountEffect` |
| 已有 current | `HooksDispatcherOnUpdate` | `updateState` / `updateEffect` |
| 在 `useEffect` 回调里再调 Hook | `ContextOnlyDispatcher` | `throwInvalidHookError` |

所以除了「不能在条件里改变 Hook 数量」，还有「不能在 effect 里调 `useState`」。那时函数表已经换成会扔错的那份。对齐 [卡颂 · Hooks 数据结构](https://react.iamkasong.com/hooks/structure.html)。

第二，两个都叫 `memoizedState` 的字段。单个 hook 节点长这样，不要和 fiber 的同名字段混在一起：

```js
const hook = {
  memoizedState: null, // 这一个 hook 自己的值
  baseState: null,
  baseQueue: null,
  queue: null, // 待处理的 Update 环
  next: null, // 下一个 hook
}
```

`fiber.memoizedState` 是这条函数组件的 hooks 链表头。`hook.memoizedState` 是这一个 hook 自己的数据。`useState` / `useReducer` 放当前 state。`useRef` 放 `{ current }`。`useMemo` 放 `[计算结果, deps]`，`useCallback` 放 `[函数本身, deps]`。`useEffect` / `useLayoutEffect` 放 effect 对象（create / destroy / deps），effect 链表同时还在 `fiber.updateQueue`。`useContext` 不占这份 memoizedState，走 `readContext`。`useState` 内部就是预设了 reducer 的 `useReducer`。Update 怎么按 Lane 筛选，见 [10](./10-state-update.md)。

现在记不住 dispatcher 三张表，也能写页面。你遵守两条约定即可：每次 render 调用同一批 Hook；不要在 effect 里再调 `useState`。条件分支里增减 Hook 数量，会让 `hook.next` 和上一次对错位。

Pombo 文末的作业，官方都有：`style` 对象由 `react-dom` 展开；children 数组由 JSX 运行时打平；`useEffect` 放在 commit 之后的 passive effects；按 `key` 调和在 `ReactChildFiber.js`。

## 看完你应该能

- 说明函数组件没有 DOM，子元素是把函数执行一遍的返回值。
- 按时间讲清 `useState`：首次用初始值，点击只入队，下次 render 才算出新 state。
- 说出 Hook 靠调用顺序对齐，条件里增减调用会把 state 安错位置。
- 指出 commit 插入节点时，要向上找到真正有 DOM 的父 fiber。
- 区分 fiber 上的 hooks 链表头，和单个 hook 自己保存的那份 state。
