# 6. Didact 对照真实源码（16.8–17）

Pombo 写 Didact 的目的之一：变量名、函数名尽量和官方一致，方便你在真实调用栈里对上号。这一章把教学实现钉到 **facebook/react**，并列出原文 Epilogue 说的「React 多做了什么」。

读 tag 时：**16.8–17.x** 仍能看到 expirationTime；**18+** 同一文件里换成 Lane / `flags`。骨架没变。

## 入门

Didact 像一份同名路标的小区地图。小区里的路还在，正式城区把一条路拆成了上车线和下车线，还加了限行。你带着小区地图进城，先对路名，再看哪几条限行是后来加的。

路名对上之后，最小的一条街是这样：

```js
// 概念对齐，不是源码摘抄
function performUnitOfWork(unitOfWork) {
  const next = beginWork(current, unitOfWork, renderLanes)
  if (next === null) completeUnitOfWork(unitOfWork)
  else workInProgress = next
}
```

`beginWork` 负责向下：调你的组件、调和子节点。没有 child 了，`completeUnitOfWork` 里会走到 `completeWork`：创建 host 实例，把子树的标记冒泡到 `subtreeFlags`。Didact 把这两段揉进一个函数，而且在向下的阶段就 `createDom`。官方多在向上时创建，这样子节点先完成，父节点才能一次把孩子挂好。

对着上面这几行，把名字读出声。`current` 是屏幕上那棵树上的对应节点。`unitOfWork` 是正在算的这一个。`renderLanes` 是这一趟允许处理的优先级。返回值 `next` 若还有 child，循环就把 `workInProgress` 设成它，相当于 Didact 里 `nextUnitOfWork = fiber.child`。返回空，说明这条枝走到头了，改成向上收尾。

你在自己的函数组件里下断点，调用栈会比这个草图多两层：`updateFunctionComponent`，然后 `renderWithHooks`，最里面才是你的函数。草图先记住「向下 / 向上」这一分叉即可。初级的表负责把 Didact 的变量名逐个换掉。

## 初级

**第 1 步，先对调用栈。** 在真实应用的函数组件里打一个断点，开发构建下大致是：

```js
// workLoopSync / workLoopConcurrent   ReactFiberWorkLoop.js
//   performUnitOfWork                 ReactFiberWorkLoop.js
//     beginWork                       ReactFiberBeginWork.js
//       updateFunctionComponent       ReactFiberBeginWork.js
//         renderWithHooks             ReactFiberHooks.js
//           YourComponent()           你的源码
```

你的函数出现在 `renderWithHooks` 里面。再往上是调和，浏览器不会直接调用你的组件。

从上往下，每一层只做一件事：

- `workLoopSync` / `workLoopConcurrent`：这一趟要不要让出主线程。17 的默认更常是 sync。
- `performUnitOfWork`：处理当前这一个 fiber，和 Didact 同名。
- `beginWork`：向下。决定 mount 还是 update，然后调和子节点。
- `updateFunctionComponent`：因为这个 fiber 的 tag 是函数组件。
- `renderWithHooks`：选好 dispatcher，沿着 hook 链表取出上一次的 state。
- `YourComponent`：你写的函数。它 return 的元素这一刻还不是 DOM。

断点停在你的函数里时，页面上多半仍是上一次 commit 的样子。DOM 要等子树走完，`completeWork` 向上创建 host，再进入 commit 才会变。

这串栈对应的文件就在名字右边。工作循环和 `performUnitOfWork` 在 `ReactFiberWorkLoop.js`。`beginWork` 和 `updateFunctionComponent` 在 `ReactFiberBeginWork.js`。`renderWithHooks` 在 `ReactFiberHooks.js`。

你不用一次打开这三个大文件。先在断点的调用栈里点进去，对上函数名即可。17 的开发构建里，这几个名字都还在；变的是优先级字段，从 expirationTime 换成后面的 Lane。

**第 2 步，`beginWork` 用 current 区分首次和更新。** `beginWork(current, workInProgress, renderLanes)` 里，`current === null` 表示 mount。[卡颂](https://react.iamkasong.com/process/beginWork.html) 把更新时的短路写清楚了：旧 props 和新 props 相同、type 没变、当前 fiber 的 lanes 不在这次 `renderLanes` 里，就走 `bailoutOnAlreadyFinishedWork`，直接复用 `current.child`。否则按 `workInProgress.tag` 进入 `updateFunctionComponent` / `updateHostComponent`，最后都进 `reconcileChildren`。

```js
if (current === null) {
  workInProgress.child = mountChildFibers(...)
} else {
  workInProgress.child = reconcileChildFibers(...)
}
```

`mountChildFibers` 不打 `Placement`。`reconcileChildFibers` 才打 effect 标记。

**第 3 步，`completeWork` 向上。** 函数组件多数 tag 直接返回，没有 DOM 可建。`HostComponent` 创建 `stateNode`，`appendAllChildren`，再把子树 flags 冒泡。16/17 在 `completeUnitOfWork` 里把带 `effectTag` 的节点接到 `effectList` 上，commit 从 `rootFiber.firstEffect` 走到 `lastEffect`。见 [completeWork](https://react.iamkasong.com/process/completeWork.html)。

**第 4 步，把教学名字换成源码名字。** 读 16.8 及以后的文件时，按这张表找：

| Didact | 真实源码（约 16.8+） |
| --- | --- |
| `createElement` | `react` 包 `createElement` / 17+ `jsx` |
| `render` | 17：`ReactDOM.render`；18+：`root.render` → `updateContainer` |
| `nextUnitOfWork` | 模块级 `workInProgress` |
| `performUnitOfWork` | 同名 |
| `workLoop` | `workLoopSync` / `workLoopConcurrent` |
| `parent` | **`return`** |
| `dom` | host 组件的 **`stateNode`** |
| `wipRoot` | `FiberRoot.current.alternate` |
| `currentRoot` | `FiberRoot.current` |
| `alternate` | 同名 |
| `effectTag` | **`flags`** 位掩码 |
| `deletions` 数组 | fiber 上的 `deletions`，再冒泡 |
| `wipFiber.hooks` 数组 | **`memoizedState` 链表** |
| `hookIndex` | 遍历 `hook.next` |
| `requestIdleCallback` | **`scheduler` 包** |

**最容易记混：** `wipRoot` 不是一个全局变量的名字。源码里正在算的那棵，是 `FiberRoot.current.alternate`。`workInProgress` 这个模块级变量才对应 Didact 的 `nextUnitOfWork`，它沿着树走，走完不一定等于根。

## 中级

你在组件里打断点时，看到的现象可以逐层对上表。下面这个按钮一被点击，开发构建的栈就是第 1 步那一串。

```jsx
function Counter() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>{n}</button>
}
```

`setN` 之后，根通过 `updateContainer` 进入工作循环（18 起入口是 `root.render`，17 是 `ReactDOM.render`）。`performUnitOfWork` 走到 Counter 的 fiber，`beginWork` 发现它是函数组件，`renderWithHooks` 调用你的函数，`useState` 沿 `memoizedState` 链表取出上一轮的 `n`。返回的 `<button>` 在 `reconcileChildFibers` 里和 current 上的 button 比 type。type 没变，复用 `stateNode`，打上更新标记。子节点做完，`completeWork` 向上冒泡。commit 从带标记的节点改按钮文字。

若父组件 props 没变、也没有待处理更新，`bailoutOnAlreadyFinishedWork` 会跳过整棵子树，直接复用 `current.child`。你给子组件套 `React.memo`，子函数没再执行，就是这条短路。`PureComponent` 也走这里。Didact 没有这层，每次都从根把函数重新跑完，所以教学实现里看不到「子组件没刷新」。

调度上的让出仍看 `workLoopConcurrent`。这一章的版本基线是 16.8–17，那时默认更常走 `workLoopSync`，while 中间不询问要不要让出。你在 17 的页面上感觉点击很同步，和「已经有 Fiber」不矛盾：结构能暂停，入口仍把循环跑完。

再往下看 commit。16/17 在 `completeUnitOfWork` 里把带标记的节点接到 `effectList`，从 `firstEffect` 走到 `lastEffect`。按钮文字变了，是这条链表上的更新节点在 commit 里改了 `stateNode`，不是 `renderWithHooks` 里改的。

## 高级

原文 Epilogue 里，生产环境比教学实现多做的事，现在记不住也能写页面。你写组件时按普通的 props、state、列表来即可。读性能问题或读源码时再回来看这两条。

第一，跳过和复用。Didact 每次从根走完整棵树，WIP 也总是新对象。官方在 props 没变、没有 pending update、context 没变时 `bailout`，子树不进 `updateFunctionComponent`。`PureComponent` 和 hooks 的 `bailoutOnAlreadyFinishedWork` 都走这里。Commit 侧，子树 `flags` / `subtreeFlags` 为 0 就整枝跳过；16 早期还有一条更显眼的 effect list，只串「要改 DOM 或要跑 effect」的 fiber。Fiber 对象本身也复用：`createWorkInProgress` 优先拿 `current.alternate` 那块内存改字段，两套节点轮流当 current 和 WIP，减少 GC。

第二，优先级，以及 17 你能看见的表面变化。Didact 在 render 中途又来一次 `setState`，会丢掉整棵 WIP，从根再来。16 用 `expirationTime` 决定这次算不算、能不能被打断；18 换成 Lane，见 [07](./07-react-18-source.md)。高优先级可以打断低优先级的 WIP，打断后低优先级的工作会重做。17 把事件委托从 `document` 改到根容器，JSX 新运行时是 `jsx()`，对外几乎没有新特性。Lane 已在实验路径出现，稳定并发仍要等 18。合成事件、受控表单、Suspense、Error Boundary、Profiler、hydration 都挂在同一套 Fiber 上，不另起调和器。

打开仓库按这个顺序，一次只搜一个名字：

1. `packages/react/src/jsx/ReactJSXElement.js`：元素长什么样。
2. `packages/react-reconciler/src/ReactFiber.js`：节点字段。
3. `ReactFiberWorkLoop.js`：搜 `performUnitOfWork`。
4. `ReactFiberBeginWork.js`：搜 `updateFunctionComponent`。
5. `ReactFiberCompleteWork.js`：搜 `appendAllChildren`。
6. `ReactFiberHooks.js`：搜 `updateReducer` 或 `mountWorkInProgressHook`。
7. `ReactFiberCommitWork.js`：搜 `commitMutationEffects`。
8. `ReactChildFiber.js`：Diff，配合 [09](./09-diff.md)。

然后带着「Didact 缺了优先级」去读 18 的 `ReactFiberLane.js`，以及 [10](./10-state-update.md) 的 Update 队列。现在背不下这八个文件也能写页面。你在自己的组件里打断点，能对上 `beginWork` 和 `renderWithHooks`，这篇的目标就达到了。17 还有几处表面上的变化，不影响这条主路径：事件委托从 `document` 改到根容器，JSX 运行时换成 `jsx()`，对外几乎没有新特性。Lane 已在实验路径出现，稳定并发仍要等 18。

## 看完你应该能

- 在脑中放下一串调用栈：工作循环、`beginWork`、你的函数组件、`renderWithHooks`。
- 把 Didact 的 `parent`、`dom`、`effectTag`、`hooks` 说成 `return`、`stateNode`、`flags`、`memoizedState`。
- 说明向下是调和，向上才创建 host 实例并冒泡标记。
- 说出 bailout 是「props 没变就复用旧的子 fiber」，以及这和 `React.memo` 是一条路。
- 知道 17 换了事件挂载点和 JSX 运行时，Fiber 主路径的文件还在。
