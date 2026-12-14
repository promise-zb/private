# 6. Didact 对照真实源码（16.8–17）

Pombo 写 Didact 的目的之一：变量名、函数名尽量和官方一致，方便你在真实调用栈里对上号。这一章把教学实现钉到 **facebook/react**，并写清什么时候整棵子树可以不再执行。优先级字段的算法见 [07](./07-react-18-source.md)，列表匹配见 [09](./09-diff.md)。

读 tag 时：**16.8–17.x** 仍能看到 expirationTime；**18+** 同一文件里换成 Lane / `flags`。骨架没变。

## 入门

### 向下和向上在真实循环里是两步

`beginWork` 返回 child，返回空则改为 `completeUnitOfWork`。

```js
function performUnitOfWork(unitOfWork) {
  const next = beginWork(current, unitOfWork, renderLanes)
  unitOfWork.memoizedProps = unitOfWork.pendingProps
  if (next === null) completeUnitOfWork(unitOfWork)
  else workInProgress = next
}
```

### 你的函数在 `renderWithHooks` 里面

开发构建里，组件外面是调和，不是浏览器直接调用。

```js
// workLoopSync / workLoopConcurrent    ReactFiberWorkLoop.js
//   performUnitOfWork                  ReactFiberWorkLoop.js
//     beginWork                        ReactFiberBeginWork.js
//       updateFunctionComponent        ReactFiberBeginWork.js
//         renderWithHooks              ReactFiberHooks.js
//           YourComponent()
```

### 每一层只做一件事

从工作循环到你的 return，DOM 还没改。

| 函数 | 做的事 |
| --- | --- |
| `workLoopSync` / `workLoopConcurrent` | 这一趟让不让出 |
| `performUnitOfWork` | 处理当前这一个 fiber |
| `beginWork` | 向下，mount 或 update，再调和孩子 |
| `updateFunctionComponent` | tag 是函数组件时进来 |
| `renderWithHooks` | 换 dispatcher，取出上一次的 state |
| `YourComponent` | 返回元素，这一刻还不是 DOM |

### 名字按这张表换

读 16.8 及以后的文件时，先对上 Didact 的变量。

| Didact | 真实源码（约 16.8+） |
| --- | --- |
| `createElement` | `react` 包 `createElement` / 17+ `jsx` |
| `render` | 17：`ReactDOM.render`；18+：`root.render` → `updateContainer` |
| `nextUnitOfWork` | 模块级 `workInProgress` |
| `performUnitOfWork` | 同名 |
| `workLoop` | `workLoopSync` / `workLoopConcurrent` |
| `parent` | **`return`** |
| `dom` | host 组件的 **`stateNode`** |
| `wipRoot` | 正在算的 rootFiber，挂在 `FiberRoot.current.alternate` |
| `currentRoot` | `FiberRoot.current` |
| `alternate` | 同名 |
| `effectTag` | **`flags`** |
| `deletions` 数组 | fiber 上的 `deletions` |
| `wipFiber.hooks` 数组 | **`memoizedState` 链表** |
| `hookIndex` | 顺着 `hook.next` |
| `requestIdleCallback` | **`scheduler` 包** |

## 初级

### `beginWork` 的三个参数是旧节点、新节点、这一趟的优先级

`current === null` 表示这个 fiber 是新建的。

```js
beginWork(current, workInProgress, renderLanes)
```

### props 相同而且没有待处理更新，就准备跳过

旧 props 和新 props 是同一引用、类型没变、这一趟的 `renderLanes` 也碰不到这个节点的更新时，不再调用组件函数。

| 条件 | 结果 |
| --- | --- |
| `oldProps !== newProps` | 要更新，`didReceiveUpdate` |
| context 变了 | 要更新 |
| `lanes` 和 `renderLanes` 有交集 | 要更新 |
| 上面都没有 | 走 bailout |

### bailout 复用 current 上的子链表

`bailoutOnAlreadyFinishedWork` 在子树也没有待处理优先级时直接返回，父组件函数不再执行，孩子也不会重新建。

```js
function bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes) {
  if (!includesSomeLane(renderLanes, workInProgress.childLanes)) {
    return null
  }
  cloneChildFibers(current, workInProgress)
  return workInProgress.child
}
```

### 子树还有优先级时，父函数可以不跑，孩子仍要走进去

`cloneChildFibers` 把 current 的孩子复制到 workInProgress 上，返回第一个孩子，循环继续处理那些还挂着更新的子孙。

| `childLanes` 与 `renderLanes` | 行为 |
| --- | --- |
| 没有交集 | 返回 `null`，整枝跳过 |
| 有交集 | 克隆孩子链表，返回 `child` |

### 跳过时要把没算到的优先级记下来

`markSkippedUpdateLanes` 让这一趟没包含的 lane 留在根上，否则被跳过的更新会丢。

```js
// bailout 时
markSkippedUpdateLanes(workInProgress.lanes)
markSkippedUpdateLanes(workInProgress.childLanes)
```

### `mountChildFibers` 不打 `Placement`

`current === null` 时走它，更新才走 `reconcileChildFibers`，避免首屏每个节点都标成插入。

```js
function reconcileChildren(current, workInProgress, nextChildren, renderLanes) {
  if (current === null) {
    workInProgress.child = mountChildFibers(workInProgress, null, nextChildren, renderLanes)
  } else {
    workInProgress.child = reconcileChildFibers(
      workInProgress,
      current.child,
      nextChildren,
      renderLanes,
    )
  }
}
```

### `completeWork` 向上创建宿主并冒泡标记

函数组件多数没有 DOM，`HostComponent` 创建 `stateNode` 并 `appendAllChildren`。

```js
// completeUnitOfWork
//   completeWork
//   把 flags 并进父节点的 subtreeFlags
//   有 sibling 就把它设成下一个 workInProgress
```

### 16/17 的 commit 从 effect 链表走

`completeUnitOfWork` 把带标记的节点接到 `firstEffect` / `lastEffect`，18 起改成看 `subtreeFlags`，两种都是「只处理有副作用的枝」。

| 时期 | 结构 |
| --- | --- |
| 16/17 | `rootFiber.firstEffect` 走到 `lastEffect` |
| **≥18** | `subtreeFlags` 为 0 则跳过 |

## 中级

### 一次点击对上这串栈

`setN` 之后从 `updateContainer` 进入循环，数字要等 commit 才出现在按钮上。

```jsx
function Counter() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>{n}</button>
}
```

| 步骤 | 函数 |
| --- | --- |
| 入口 | `updateContainer` |
| 走到 Counter | `performUnitOfWork` → `beginWork` |
| 执行函数 | `renderWithHooks` |
| 取出 `n` | 沿 `memoizedState` |
| 比较 `<button>` | `reconcileChildFibers` |
| 向上 | `completeWork` |
| 改文字 | commit 里的 mutation |

### `React.memo` 走的就是 props 比较加 bailout

比较函数认为 props 相等，而且没有自己的更新时，子函数不再进入 `renderWithHooks`。

```jsx
const Child = React.memo(function Child({ text }) {
  return <span>{text}</span>
})
```

| 写在组件上的 | 源码里的落点 |
| --- | --- |
| `React.memo(fn)` | 类型是 memo，更新时先比较 props |
| `React.memo(fn, compare)` | `compare` 返回 true 表示相等，可以 bailout |
| `PureComponent` | class 上的浅比较，同样进 bailout |
| `shouldComponentUpdate` | 返回 false 时这棵子树按 bailout 处理 |

### 默认比较是浅比较

`memo` 不传第二个参数时，每个 prop 用 `Object.is` 比一次，对象字面量每次都是新引用，比较会失败。

| props | 浅比较 |
| --- | --- |
| `text="a"` 再次传入 `"a"` | 相等 |
| `style={{ color: 'red' }}` 每次新建 | 不相等 |
| `onClick={setN}`，`setN` 身份稳定 | 相等 |

### context 变了不能 bailout

`checkScheduledUpdateOrContext` 看到 `dependencies` 里的 context 版本变了，即使 props 是同一引用，也要重新执行函数。

```js
// fiber.dependencies 里记下读过的 context
// provider 的 value 变了 → 消费者 didReceiveUpdate
```

### Hooks 在 bailout 时整条链表复用

`bailoutHooks` 把 current 的 `memoizedState` 抄到 workInProgress 上，这一轮不再 `mountWorkInProgressHook`。

```js
function bailoutHooks(current, workInProgress, renderLanes) {
  workInProgress.memoizedState = current.memoizedState
  workInProgress.updateQueue = current.updateQueue
}
```

### Fiber 对象也复用

`createWorkInProgress` 优先拿 `current.alternate`，两套节点轮流当 current 和 WIP。

| 轮次 | A 对象 | B 对象 |
| --- | --- | --- |
| 第一次 commit 之后 | current | alternate |
| 下一次 render | 被读 | 被写成 workInProgress |
| 下一次 commit | alternate | current |

### 17 的默认循环多半是 sync

结构从 16 就能在节点之间停下，`ReactDOM.render` 仍走 `workLoopSync`，中间不问 `shouldYield`。

```js
function workLoopSync() {
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress)
  }
}
```

### 打开仓库时一次只搜一个名字

路径都在 `packages/` 下面，Diff 和队列分别留给后面两章。

| 顺序 | 去哪 |
| --- | --- |
| 1 | `react/src/jsx/ReactJSXElement.js` |
| 2 | `react-reconciler/src/ReactFiber.js` |
| 3 | `ReactFiberWorkLoop.js` 搜 `performUnitOfWork` |
| 4 | `ReactFiberBeginWork.js` 搜 `updateFunctionComponent`、`bailoutOnAlreadyFinishedWork` |
| 5 | `ReactFiberCompleteWork.js` 搜 `appendAllChildren` |
| 6 | `ReactFiberHooks.js` 搜 `renderWithHooks` |
| 7 | `ReactFiberCommitWork.js` 搜 `commitMutationEffects` |
| 8 | `ReactChildFiber.js` 配合 [09](./09-diff.md) |

## 高级

### `attemptEarlyBailoutIfNoScheduledUpdate` 是更新路径上的总入口

props 相同且这次没有排到自己身上的更新时，先尝试整棵 bailout，子树有 `childLanes` 才继续往下克隆。

```js
if (oldProps === newProps && !hasContextChanged() && !hasScheduledUpdateOrContext) {
  return attemptEarlyBailoutIfNoScheduledUpdate(current, workInProgress, renderLanes)
}
```

### 只有孩子要更新时，函数组件可以跳过自己的 Hooks

当前 fiber 的 `lanes` 不在这趟 `renderLanes` 里，就 `bailoutHooks`，然后仍根据 `childLanes` 决定要不要进入孩子。

| 自己的 `lanes` | 子树的 `childLanes` | 结果 |
| --- | --- | --- |
| 不在这趟里 | 不在这趟里 | 返回 `null` |
| 不在这趟里 | 在这趟里 | 不执行函数，克隆孩子后返回 child |
| 在这趟里 | 任意 | 进入 `renderWithHooks` |

### `SimpleMemoComponent` 把比较嵌进 beginWork

函数组件外面包了 `memo` 且使用默认比较时，会走这条更短的类型，比较失败才把 `tag` 转去真正渲染。

| 类型 | 行为 |
| --- | --- |
| 普通函数组件 | 父组件重新执行就一定会调用它，除非父级已经 bailout |
| `memo` | 自己在 `beginWork` 里再比一次 props |
| `PureComponent` | 在 class 更新里浅比较 `state` 和 `props` |

### 开发环境的 Strict Mode 会多渲染一次

多出来的那一次用来模拟「render 被丢掉再重做」，commit 仍是你看得见的那一轮，所以组件函数要能重复执行。

```js
// 开发构建：renderWithHooks 可能连续进入两次
// 第一次的结果丢掉
// 第二次的结果进入 completeWork
```

### Hydration 仍走同一套 begin / complete

`hydrateRoot` 给已有 DOM 打上 `Hydrating`，`completeWork` 去对现成节点，对不上再退回客户端创建，宿主配置变了，Fiber 链表没变。

| 模式 | `completeWork` 对宿主 |
| --- | --- |
| 普通客户端渲染 | `createInstance` |
| hydration | 复用容器里已有的 DOM，能对上就不创建 |

### 16 的 `expirationTime` 决定这一趟算不算

节点上一个数字表示优先级，18 起同一位置换成 `lanes`。bailout 看的「这趟碰不碰得到我」从比较数字变成按位与。

```js
// 16：fiber.expirationTime 和当前渲染的 expirationTime 比较
// 18：includesSomeLane(renderLanes, fiber.lanes)
// 跳过的条件变了，cloneChildFibers 这条路还在
```

### 高优先级打断之后，bailout 的前提要重新看

WIP 丢掉重来时，上一轮已经判过「可以跳过」的节点会再走一次 `beginWork`，props 和 lanes 以新的 current 为准。

| 事件 | bailout |
| --- | --- |
| 低优先级渲染进行中 | 已经跳过的枝留在未完成的 WIP 上 |
| 点击打断 | 那份 WIP 作废 |
| 点击这次 render | 按点击的 `renderLanes` 重新判断 |

### 错误边界接在同一条 work loop 上

子树抛错时 `throwException` 向上找 `ErrorBoundary`，被接住的那一层改成渲染 fallback，不另起一套遍历。

```js
// beginWork / 子调用抛错
// unwind 到最近的 class 边界或 Suspense
// 该 fiber 再走一遍 beginWork，孩子换成 fallback
```

### Didact 每次从根把函数跑完

教学实现没有 `childLanes`，也没有 `React.memo`，所以看不到「父组件更新了、子函数没执行」。

| | Didact | 官方 |
| --- | --- | --- |
| 每次 `setState` | 从根执行遇到的函数组件 | 能 bailout 的枝跳过 |
| Fiber 对象 | 常是新对象 | `alternate` 复用 |
| 优先级 | 没有，来了就重做整棵 WIP | 16 用 expirationTime，18 用 Lane |

## 看完你应该能

- 在脑中放下一串调用栈：工作循环、`beginWork`、`renderWithHooks`、你的函数组件。
- 把 Didact 的 `parent`、`dom`、`effectTag`、`hooks` 说成 `return`、`stateNode`、`flags`、`memoizedState`。
- 说明向下是调和，向上才创建 host 实例并冒泡 `subtreeFlags`。
- 说出 bailout 是 props 没变、这一趟也没有自己的更新时复用 `current.child`，子树还有 `childLanes` 就只克隆孩子继续向下。
- 把 `React.memo`、`PureComponent`、`shouldComponentUpdate` 对上同一次「可以不调用渲染函数」的判断。
- 知道 17 换了事件挂载点和 JSX 运行时，Fiber 主路径的文件还在，默认循环仍常是 `workLoopSync`。
