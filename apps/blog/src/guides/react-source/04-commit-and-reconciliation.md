# 4. Render / Commit 与调和

对应原文 **Step V–VI**。三件设计从这里定型，一直用到 React 19：

1. **Render 阶段**只建 fiber 树，可被打断
2. **Commit 阶段**一次性改 DOM，不能打断
3. 下一轮 render 拿上一轮 commit 完的树做 diff（调和）

同级怎么按 `key` 匹配，见 [09](./09-diff.md)。更新怎么进队列，见 [10](./10-state-update.md)。调度器何时调用这三步，见 [07](./07-react-18-source.md)。

## 入门

### Render 只在草稿纸上改

`wipRoot` 是这一轮的根，`nextUnitOfWork` 变成空才说明算完，然后才 `commitRoot()`。

```js
function workLoop(deadline) {
  let shouldYield = false
  while (nextUnitOfWork && !shouldYield) {
    nextUnitOfWork = performUnitOfWork(nextUnitOfWork)
    shouldYield = deadline.timeRemaining() < 1
  }
  if (!nextUnitOfWork && wipRoot) commitRoot()
  requestIdleCallback(workLoop)
}
```

### 屏幕上那棵叫 current

`currentRoot` 指向已经提交过的树，算到一半停下来时，页面仍是这一棵。

```js
// currentRoot：用户看见的
// wipRoot：这一轮正在算的
// 让出时不调用 commitRoot
```

### 开始一轮时，新根指着旧根

`alternate` 把两棵树的对应节点连起来，第一次挂载时旧根还是空的。

```js
function render(element, container) {
  wipRoot = {
    dom: container,
    props: { children: [element] },
    alternate: currentRoot,
  }
  deletions = []
  nextUnitOfWork = wipRoot
}
```

### `performUnitOfWork` 里不再 `appendChild`

这一阶段只准备 DOM 对象并建子 fiber，文档结构要等 commit。

| 阶段 | 碰文档吗 |
| --- | --- |
| render | 不插入、不删 |
| commit | `appendChild`、改属性、`removeChild` |

### Commit 从这一轮的根走一遍

先处理删除，再从 `wipRoot.child` 往下把标记落到 DOM 上，最后把 current 指针换过来。

```js
function commitRoot() {
  deletions.forEach(commitWork)
  commitWork(wipRoot.child)
  currentRoot = wipRoot
  wipRoot = null
}
```

## 初级

### 双缓冲是两棵结构相同的 Fiber 树

每个逻辑节点最多两份对象，一份在 current，一份在 workInProgress，用 `alternate` 互指。

```js
currentFiber.alternate = workInProgressFiber
workInProgressFiber.alternate = currentFiber
```

### 提交成功才交换根指针

`FiberRoot.current` 从旧的 rootFiber 改指到刚算完的那一棵，下一轮再把旧的那份当成草稿纸复用。

| 时机 | `FiberRoot.current` |
| --- | --- |
| render 进行中 | 仍指着屏幕上那棵 |
| commit 完成 | 指着刚才的 workInProgress |
| 这一轮被打断 | 不交换，屏幕保持上一次 commit |

### Mount 时根上已经有一棵空的 current

所以第一次进入子节点也可以走「更新」那条打标逻辑，而不是给每一个新节点各插一次。

```js
// FiberRoot 创建时：
// current = 一棵空的 HostRoot fiber
// 它的 alternate 留给第一次 render
```

### 「递」是 `beginWork`

它创建或复用子 fiber，返回值是下一个要进入的 child，没有 child 就改为向上。

```js
// beginWork（递）
//   按 tag 更新这一节点
//   reconcileChildren
//   返回 workInProgress.child
```

### 「归」是 `completeWork`

宿主节点在这时创建 `stateNode`，把已经完成的子孙 DOM 接到自己身上，再把子树标记冒泡上去。

```js
// 没有 child → completeWork（归）
// Host：创建 DOM，appendAllChildren
// 然后找 sibling；没有就 return 到父节点
```

### 归到根时，内存里有一棵离屏 DOM

首屏 commit 往往只把这棵已经接好的树插进容器一次。

| 阶段 | DOM 在哪 |
| --- | --- |
| `completeWork` | 父子 DOM 在内存里接好，还没进容器 |
| 根上的那一次插入 | 整棵放进 `container` |
| 用户看见 | 这一次插入之后 |

### 同位置、同 `type` 就复用 DOM

Didact 的 `reconcileChildren` 一边走新元素，一边走旧 fiber 链表，官方的 `key` 匹配在 [09](./09-diff.md)。

| 条件 | 动作 | 标记 |
| --- | --- | --- |
| 两边都有，且 `type` 相同 | 复用 `oldFiber.dom`，换新 props | `UPDATE` |
| 有新元素，对不上 type 或没有旧节点 | 新建 fiber | `PLACEMENT` |
| 有旧 fiber，对不上或没有新元素 | 旧节点要删 | `DELETION` |

```js
const sameType = oldFiber && element && element.type === oldFiber.type
if (sameType) {
  newFiber = {
    type: oldFiber.type,
    props: element.props,
    dom: oldFiber.dom,
    alternate: oldFiber,
    effectTag: 'UPDATE',
  }
}
```

### 删除标记打在旧 fiber 上

新树上没有这些节点，所以另存在 `deletions` 里，commit 一开始就处理。

```js
// 旧 fiber.effectTag = 'DELETION'
// deletions.push(oldFiber)
// commitRoot 里先 commitWork(deletions)
```

## 中级

### 全局四个名字对上 16 的主路径

教学用模块级变量，真实的根对象是 `FiberRoot`，上面还有优先级和调度回调，那部分见 [07](./07-react-18-source.md)。

| Didact | 源码里对应的角色 |
| --- | --- |
| `nextUnitOfWork` | 当前这个 `workInProgress` |
| `currentRoot` | `FiberRoot.current` |
| `wipRoot` | 这一轮的 rootFiber，即 current 的 `alternate` |
| `deletions` | 父 fiber 上的 `deletions` |

### `createWorkInProgress` 优先复用 alternate 那块内存

下一轮把上一轮的 current 当成底稿，改 `pendingProps` 和指针，而不是每次都 `new` 一棵全新的树。

```js
function createWorkInProgress(current, pendingProps) {
  let workInProgress = current.alternate
  if (workInProgress === null) {
    workInProgress = createFiber(current.tag, pendingProps, current.key)
    workInProgress.alternate = current
    current.alternate = workInProgress
  } else {
    workInProgress.pendingProps = pendingProps
    workInProgress.flags = NoFlags
  }
  return workInProgress
}
```

### `beginWork` 用 current 区分第一次和更新

`current === null` 表示这个节点是新上来的，否则拿 `memoizedProps` 和 `pendingProps` 比较。短路复用子树见 [06](./06-map-to-real-source.md)。

```js
function beginWork(current, workInProgress, renderLanes) {
  if (current !== null) {
    // 更新：可能复用子 fiber
  }
  // 按 workInProgress.tag 进入对应的 update
  // 最后 reconcileChildren
}
```

### `reconcileChildren` 选择打不打标记

`mountChildFibers` 和 `reconcileChildFibers` 是同一套实现，差别是要不要记录副作用。

| 函数 | 何时 | `Placement` |
| --- | --- | --- |
| `mountChildFibers` | 这个节点还没有 current | 不打，避免每个节点插入一次 |
| `reconcileChildFibers` | 更新 | 该插入、该删除才打 |

### `completeWork` 对宿主调用 `appendAllChildren`

孩子的 DOM 接到当前宿主上，函数组件多数 tag 没有实例可建，直接返回。

```js
// HostComponent：
//   stateNode = createInstance(...)
//   appendAllChildren(stateNode, workInProgress)
//   冒泡 subtreeFlags
```

### Commit 拆成 mutation、layout、passive

标记在 render 里打好，commit 按这个顺序落到宿主和 effect 上，中间不让出。

| 子阶段 | 做什么 |
| --- | --- |
| before mutation | DOM 还是旧的，读快照；为 passive 登记回调 |
| **mutation** | `Placement` / `Update` / `Deletion`，卸旧 ref |
| **layout** | DOM 已是新的、还没绘制：`useLayoutEffect`、`componentDidMount` / `Update`、新 ref |
| **passive** | 绘制之后：`useEffect` 的销毁和创建 |

### 三个子阶段对应你写过的 API

`useLayoutEffect` 能读到新布局，是因为它在绘制前；`useEffect` 不挡这次绘制，是因为它在 passive。

```jsx
useLayoutEffect(() => {
  // mutation 之后、浏览器绘制之前
})
useEffect(() => {
  // 绘制之后
})
```

### 16/17 用 effect 链表走有标记的节点

归的过程中把带副作用的 fiber 串成 `firstEffect` 到 `lastEffect`，commit 只走这条链。

```js
// completeUnitOfWork：
// fiber.nextEffect = ...
// root.firstEffect → ... → root.lastEffect
```

### 18 起用 `subtreeFlags` 跳过干净子树

父节点看见子树标记是 0，就不再走进去，Didact 每次 commit 都走完整棵树。

| 时期 | commit 怎么找要改的节点 |
| --- | --- |
| 16/17 | `effectList`：`firstEffect` / `nextEffect` |
| **≥18** | 从根递归，`subtreeFlags === 0` 的枝跳过 |
| Didact | 每次都 `commitWork(child)` 和 `commitWork(sibling)` |

## 高级

### `flags` 是位，一个节点可以同时带着几种标记

教学代码用一个字符串 `effectTag`。官方把插入、更新、删除、effect 收成位运算。

| 标记 | 含义 |
| --- | --- |
| `Placement` | 插入，移动也走它 |
| `Update` | 同一个节点改 props 或文本 |
| `ChildDeletion` | 这个父节点的 `deletions` 里有东西 |
| `Ref` | ref 要接上或卸下 |
| `Snapshot` | `getSnapshotBeforeUpdate` |
| `Passive` | 有 `useEffect` |
| `Layout` 一类的位 | 有 `useLayoutEffect` |
| `Hydrating` | 这段在对接已有 DOM |

### mutation 阶段按标记改宿主

插入、更新属性、删除都在这里，做完之后 DOM 已经是新树的形状。

```js
function commitMutationEffects(fiber) {
  if (fiber.subtreeFlags !== NoFlags || fiber.flags !== NoFlags) {
    // 先递归孩子
    // 再按 flags 处理自己的 Placement / Update
    // ChildDeletion 则走 deletions
  }
}
```

### layout 阶段在绘制前跑

`useLayoutEffect` 的创建函数、class 的 `componentDidMount` / `componentDidUpdate`、把新 ref 赋上去，都发生在浏览器把这一帧画出来之前。

| 调用 | 时机 |
| --- | --- |
| `useLayoutEffect` 的 destroy / create | layout |
| `useEffect` 的 destroy / create | passive |
| ref 对象的 `.current = dom` | layout，旧 ref 在 mutation 里清掉 |

### passive 被排到绘制之后

before mutation 里用调度器登记 `flushPassiveEffects`，这一次 commit 的 layout 结束、浏览器画完，回调里才执行 `useEffect`。

```js
// commitBeforeMutationEffects：scheduleCallback(flushPassiveEffects)
// commitLayoutEffects：useLayoutEffect
// 浏览器绘制
// flushPassiveEffects：useEffect
```

### 删除要找到有 DOM 的父节点，再找到有 DOM 的子孙

函数组件自己没有 `stateNode`，commit 向上找到宿主父节点，向下找到真正的宿主孩子再 `removeChild`。

```js
function commitDeletion(fiber, domParent) {
  if (fiber.dom) domParent.removeChild(fiber.dom)
  else commitDeletion(fiber.child, domParent)
}
```

### `UPDATE` 比的是新旧 props

消失的属性清掉，变化的属性写上，事件名在教学实现里直接 `addEventListener`。

```js
const isEvent = (key) => key.startsWith('on')
const isProperty = (key) => key !== 'children' && !isEvent(key)
// 旧事件 removeEventListener，新事件再 add
// 普通属性：旧的没有了就清掉，新的不同就写上
```

### 官方事件是委托，不是每个节点一个监听

16 挂在 `document`，17 起挂到根容器，这样同一页可以有多个 React 根。监听在根上，标记仍在 fiber 的更新里。

| 版本 | 监听挂在哪 |
| --- | --- |
| Didact | 节点自己的 `addEventListener` |
| 16 | `document` |
| **≥17** | 根容器 |

### 被打断的 workInProgress 不进入 commit

高优先级把这一轮丢掉时，`FiberRoot.current` 不动，下一次从 current 再克隆一份草稿纸。

```js
// render 让出：current 不变，WIP 留着等下一次
// render 被更高优先级打断：WIP 作废，current 仍是上一轮
// 只有 commitRoot 里才 current = finishedWork
```

### `pendingProps` 在这一轮写成 `memoizedProps`

`beginWork` 读 `pendingProps`，完成这个节点时抄到 `memoizedProps`，下一轮 current 上看到的就是这次提交过的 props。

```js
workInProgress.memoizedProps = workInProgress.pendingProps
```

### 根上的 finishedWork 就是即将提交的那棵树

工作循环发现没有剩余的 `workInProgress` 时，把这棵 rootFiber 交给 `commitRoot`，提交过程包在同步的最高优先级里跑完。

| 变量 | 指向 |
| --- | --- |
| `workInProgress` | 正在处理的那一个节点，走完变为空 |
| finishedWork | 这一轮的 rootFiber |
| `FiberRoot.current` | commit 之后改指 finishedWork |

## 看完你应该能

- 说清 render 只在内存里打标，commit 才 `appendChild` / 改属性 / 删除。
- 用 `alternate` 说明 current 和 workInProgress 成对，以及只有 commit 才交换 `FiberRoot.current`。
- 用「递 / 归」描述 `beginWork` 向下、`completeWork` 向上创建 host。
- 说出 mutation、layout、passive 各在绘制的哪一侧，以及 `useLayoutEffect` 和 `useEffect` 落在哪一段。
- 说明删除标记在旧 fiber 上，`deletions` 要单独收集，函数组件要向上找到有 DOM 的父节点。
- 区分 effect 链表和 `subtreeFlags`：前者是 16/17 的走法，后者用来跳过没有标记的子树。
