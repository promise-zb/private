# 5. 函数组件与 `useState`

对应原文 **Step VII–VIII**，也就是 **React 16.8** 那一层：函数也可以有状态。状态不在 class 实例上，而在 fiber 上的 hooks 链表。Update 怎么按 Lane 筛选、批处理怎么合成一次渲染，见 [10](./10-state-update.md)。

## 入门

### 函数一返回，局部变量就没了

组件函数只负责返回下一层元素，要留下来的值挂在这个函数对应的 fiber 上。

```jsx
function App(props) {
  return <h1>Hi {props.name}</h1>
}
```

### `type` 是函数本身

执行一次函数才得到子元素，这个 fiber 没有自己的 DOM。

```js
const element = Didact.createElement(App, { name: 'foo' })
// element.type === App
// App({ name: 'foo' }) 得到 h1 那张元素
```

### 孩子从函数的返回值来

调和步骤和宿主一样，变的是 children 从哪来。

```js
const isFunctionComponent = fiber.type instanceof Function
if (isFunctionComponent) updateFunctionComponent(fiber)
else updateHostComponent(fiber)
```

### 挂钩按调用顺序对上一次

第一次调用对上第一个 hook，第二次对上第二个，次数变了就会把值安错位置。

```jsx
const [n, setN] = useState(0)
const [text, setText] = useState('')
// 下一次 render 仍要按这个顺序调用
```

## 初级

### 函数组件和宿主分成两条更新

官方在 `ReactFiberBeginWork.js` 里按 `fiber.tag` 分支，名字和 Didact 对齐。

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

### 调用栈里能看见你的函数

断点停在组件里时，外面是 `renderWithHooks`，再外面是 `updateFunctionComponent` 和 `performUnitOfWork`。

```js
// performUnitOfWork
//   beginWork
//     updateFunctionComponent
//       renderWithHooks
//         YourComponent()
```

### Commit 向上找有 DOM 的父节点

函数组件夹在中间时 `parent.dom` 是空的，插入和删除都要走到最近的宿主。

```js
let domParentFiber = fiber.parent
while (!domParentFiber.dom) {
  domParentFiber = domParentFiber.parent
}
const domParent = domParentFiber.dom
```

### 删除时自己没有 DOM 就继续向下

真正的 `removeChild` 发生在宿主子孙上。

```js
function commitDeletion(fiber, domParent) {
  if (fiber.dom) domParent.removeChild(fiber.dom)
  else commitDeletion(fiber.child, domParent)
}
```

### 执行函数前先记下当前 fiber 和第几个 hook

Didact 用数组和 `hookIndex`，官方用链表，都是按这次 render 的调用次数往下走。

```js
function updateFunctionComponent(fiber) {
  wipFiber = fiber
  hookIndex = 0
  wipFiber.hooks = []
  const children = [fiber.type(fiber.props)]
  reconcileChildren(fiber, children)
}
```

### 首次没有旧挂钩，状态用初始值

旧 fiber 上没有 hooks 时，队列是空的，`state` 就是传入的 `initial`。

```js
const oldHook =
  wipFiber.alternate &&
  wipFiber.alternate.hooks &&
  wipFiber.alternate.hooks[hookIndex]
const hook = {
  state: oldHook ? oldHook.state : initial,
  queue: [],
}
```

### 点击只把 action 放进队列

`setState` 不改当前这次 render 的 `state`，它安排一棵新的 `wipRoot`，下一次执行函数时才算。

```js
const setState = (action) => {
  hook.queue.push(action)
  wipRoot = {
    dom: currentRoot.dom,
    props: currentRoot.props,
    alternate: currentRoot,
  }
  nextUnitOfWork = wipRoot
  deletions = []
}
```

### 下一次 render 才把队列折进 state

旧 hook 上的 action 按顺序应用到 state 上，然后这个 hook 推进当前 fiber 的列表。

```js
const actions = oldHook ? oldHook.queue : []
actions.forEach((action) => {
  hook.state = action(hook.state)
})
wipFiber.hooks.push(hook)
hookIndex++
return [hook.state, setState]
```

## 中级

### 官方的链表头在 `fiber.memoizedState`

每个 hook 的 `next` 指向下一个，Didact 的数组下标就是这里的遍历。

```js
fiber.memoizedState = firstHook
firstHook.next = secondHook
// 源码：ReactFiberHooks.js 的 updateWorkInProgressHook
```

### 单个 hook 自己也有一份 `memoizedState`

和 fiber 上的同名字段不是一回事：fiber 那份是链表头，hook 这份是这一个挂钩的值。

| 字段在哪 | 存什么 |
| --- | --- |
| `fiber.memoizedState` | 第一个 hook |
| `hook.memoizedState` | 这一个 hook 的数据 |
| `hook.baseState` | 跳过低优先级更新时的基准 |
| `hook.queue` | 待处理的 Update |
| `hook.next` | 下一个 hook |

### 不同 hook 把不同的东西放进那一份 state

`useState` 放当前值，effect 放效果对象，`useRef` 放带 `current` 的对象。

| Hook | `hook.memoizedState` |
| --- | --- |
| `useState` / `useReducer` | 当前 state |
| `useRef` | `{ current }` |
| `useMemo` | `[计算结果, deps]` |
| `useCallback` | `[函数, deps]` |
| `useEffect` / `useLayoutEffect` | effect 对象：create、destroy、deps |
| `useContext` | 不占这个槽，走读 context |
| `useId` | 生成出来的 id |
| `useSyncExternalStore` | 快照 |

### `useState` 就是写死了 reducer 的 `useReducer`

payload 是函数就用它算下一份 state，否则就把它当作下一份 state。

```js
function basicStateReducer(state, action) {
  return typeof action === 'function' ? action(state) : action
}
function updateState(initialState) {
  return updateReducer(basicStateReducer, initialState)
}
```

### dispatcher 是当前这份 Hook 函数表

你写的 `useState` 实际调用 `ReactCurrentDispatcher.current.useState`，表在进入函数组件之前换好。

| 时机 | dispatcher | 实际函数 |
| --- | --- | --- |
| 还没有 hooks | `HooksDispatcherOnMount` | `mountState` / `mountEffect` |
| 已有 current | `HooksDispatcherOnUpdate` | `updateState` / `updateEffect` |
| render 过程中又 setState，重跑这一次 | `HooksDispatcherOnRerender` | 从这条更新重新取 hook |
| 在 effect 或事件里再调 Hook | `ContextOnlyDispatcher` | `throwInvalidHookError` |

### `renderWithHooks` 负责换表、调用函数、再把表收掉

当前 fiber 记在模块级变量里，函数返回之后，dispatcher 不再指向能改 state 的那一份。

```js
function renderWithHooks(current, workInProgress, Component, props) {
  currentlyRenderingFiber = workInProgress
  workInProgress.memoizedState = null
  ReactCurrentDispatcher.current =
    current === null || current.memoizedState === null
      ? HooksDispatcherOnMount
      : HooksDispatcherOnUpdate
  const children = Component(props)
  currentlyRenderingFiber = null
  return children
}
```

### 条件里增减调用，链表就会错位

上一次的第一个 hook 是 `n`，这一次第一个调用变成别的 `useState`，读到的仍是旧链表的第一格。

```jsx
if (flag) useState(0)
const [n, setN] = useState(0)
// flag 变化后，n 对上的是上一次 flag 那一格
```

### 每个组件实例是一根 fiber，队列互不影响

两个 `Counter` 是两根 fiber，各自有自己的 `memoizedState` 链表。

```jsx
function Counter() {
  const [state, setState] = useState(1)
  return <h1 onClick={() => setState((c) => c + 1)}>Count: {state}</h1>
}
```

| 点击左边 | 右边 |
| --- | --- |
| action 进左边这根 fiber 的 hook 队列 | 队列不动 |
| 下一次 render 只 fold 左边的 state | 仍是自己的数字 |

## 高级

### mount 和 update 建链表的方式不同

第一次 `mountWorkInProgressHook` 把新节点接到 `memoizedState` 后面，更新时 `updateWorkInProgressHook` 顺着 current 的 `next` 克隆到 workInProgress。

```js
function mountWorkInProgressHook() {
  const hook = { memoizedState: null, baseState: null, queue: null, next: null }
  if (workInProgressHook === null) {
    currentlyRenderingFiber.memoizedState = workInProgressHook = hook
  } else {
    workInProgressHook = workInProgressHook.next = hook
  }
  return workInProgressHook
}
```

### 更新时必须还能对上 current 上的下一个 hook

`currentHook` 走到空而组件还在调用 Hook，就是次数和上一次不一致。

| 指针 | 指向 |
| --- | --- |
| `currentHook` | 屏幕那棵树上的当前 hook |
| `workInProgressHook` | 这一轮正在建的 hook |
| `currentlyRenderingFiber` | 正在执行的函数组件 fiber |

### effect 对象另外串在 `fiber.updateQueue` 上

hook 链表记住「这个 effect 的 create 和 deps」，fiber 的 `updateQueue` 把要在 commit 里跑的 effect 再串成环，方便 passive 和 layout 各走各的。

```js
const effect = {
  tag, // 被动、layout、插入，以及这一轮 deps 变了没有
  create,
  destroy,
  deps,
  next,
}
```

### deps 用 `Object.is` 逐项比较

长度相同且每一项相等，这一轮的 effect 不带「必须执行」的标记，commit 就跳过它。

| deps | 结果 |
| --- | --- |
| 省略 | 每次 commit 都执行 |
| `[]` | mount 执行，更新时不执行 |
| `[n]` | `Object.is` 和上一次不同才执行 |
| 清理函数 | 下一次要执行 create 之前，或卸载时，先跑上一次的 destroy |

### 三种 effect 的时机不同，数据形状相同

差别在标记位和 commit 的哪一段来读，阶段本身见 [04](./04-commit-and-reconciliation.md)。

| Hook | commit 段 |
| --- | --- |
| `useInsertionEffect` | 比 layout 更早，用来插样式 |
| `useLayoutEffect` | layout，绘制前 |
| `useEffect` | passive，绘制后 |

### `useRef` 每次返回同一个对象

`memoizedState` 在 mount 时建成 `{ current: initial }`，更新时把这个对象原样返回，所以你改 `.current` 不会自己触发渲染。

```js
function mountRef(initialValue) {
  const hook = mountWorkInProgressHook()
  const ref = { current: initialValue }
  hook.memoizedState = ref
  return ref
}
```

### `useMemo` 和 `useCallback` 只是记住一对值

前者记住计算结果，后者记住函数，比较的都是 deps，它们不单独再挂一套调度。

```js
// hook.memoizedState = [nextValue, deps]
// deps 没变就返回上一对里的第一个
```

### `useContext` 记在 `dependencies` 上

读 context 时把依赖写到 fiber 的 `dependencies`，context 变了，下一轮 `beginWork` 就知道这根 fiber 不能因为 props 没变而整棵跳过。

```js
// useContext(MyContext) → readContext
// fiber.dependencies 记下这份 context 和它的版本
```

### 自定义 Hook 没有自己的 fiber

它只是在调用者的那一次 render 里继续往后取 hook，顺序算在调用它的组件身上。

```jsx
function useCount() {
  const [n, setN] = useState(0)
  return [n, setN]
}
// App 里调用 useCount，再调用 useState
// 链表上是 App 的第一格、第二格
```

### 渲染期间再 `setState` 会用重跑那一份 dispatcher

同一轮里发现队列还有新的更新，React 用 `HooksDispatcherOnRerender` 把这个函数再执行一遍，次数仍然要对上。

| 情况 | dispatcher |
| --- | --- |
| 事件里 `setState` | 不在渲染中，只入队 |
| 组件函数执行到一半又 `setState` | 改走 rerender 那一份表 |
| effect 里调用 `useState` | `ContextOnlyDispatcher`，直接抛错 |

### `dispatch` 的身份在 mount 时定下来

更新时返回的 `setState` 仍是第一次创建的那个函数，所以它不会因为父组件再渲染而换一个引用。

```js
// mountState：
const dispatch = dispatchSetState.bind(null, currentlyRenderingFiber, queue)
// updateState：
return [hook.memoizedState, queue.dispatch]
```

## 看完你应该能

- 说明函数组件没有 DOM，子元素是把函数执行一遍的返回值。
- 按时间讲清 `useState`：首次用初始值，点击只入队，下次 render 才算出新 state。
- 说出 Hook 靠调用顺序对齐，条件里增减调用会把 state 安错位置。
- 区分 `fiber.memoizedState` 和 `hook.memoizedState`，并说出常见 Hook 各自存在哪一份里。
- 说出 dispatcher 在 mount、update、rerender、非法调用时各换哪一份函数表。
- 指出 commit 插入节点时要向上找到真正有 DOM 的父 fiber，effect 的执行段不在这次函数执行里。
