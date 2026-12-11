# 4. Render / Commit 与调和

对应原文 **Step V–VI**。两件设计从这里定型，一直用到 React 19：

1. **Render 阶段**只建 fiber 树，可被打断
2. **Commit 阶段**一次性改 DOM，不能打断
3. 下一轮 render 拿上一轮 commit 完的树做 diff（调和）

## 入门

上一章像边改正式稿边誊写。誊到一半被打断，读者会看到半页。这一章改成：先在草稿纸上把整篇改完，确认没人再改了，再一次性誊到正式稿上。

草稿纸是 `wipRoot`（work in progress root）。`nextUnitOfWork` 变成空，说明这一轮算完，然后 `commitRoot()` 才碰 DOM。屏幕上已经发表的那篇是 `currentRoot`。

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

`performUnitOfWork` 里删掉 `appendChild`，只准备 DOM 节点并建子 fiber。算到一半停下来，页面仍是上一版。

开始一轮工作时，根要带着上一棵树：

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

`alternate` 指向已经画在屏幕上的那棵。第一次 mount 时 `currentRoot` 还是空的，没有旧节点可复用。第二次起，调和才能拿旧 fiber 的 `dom` 来比。

## 初级

**第 1 步，commit 一次挂上整棵树。** 先处理要删的，再从 `wipRoot.child` 往下走。走完把 `currentRoot` 指到这棵新树。

```js
function commitRoot() {
  deletions.forEach(commitWork)
  commitWork(wipRoot.child)
  currentRoot = wipRoot
  wipRoot = null
}
```

```js
function commitWork(fiber) {
  if (!fiber) return
  const domParent = fiber.parent.dom
  if (fiber.effectTag === 'PLACEMENT' && fiber.dom != null) {
    domParent.appendChild(fiber.dom)
  }
  commitWork(fiber.child)
  commitWork(fiber.sibling)
}
```

这就是官方一直沿用的两阶段。卡颂把 15 会露出半截 DOM 说得很清楚：当时调和器和渲染器交替，一个 `li` 改完再调和下一个。16 起 render 只打标。18 起 commit 还会再拆 before mutation / mutation / layout / passive，见 [07](./07-react-18-source.md)。「render 可中断、commit 同步」不变。

**第 2 步，分清「递」和「归」。** Didact 一个 `performUnitOfWork` 做完所有事。官方拆成深度优先的两段（[beginWork](https://react.iamkasong.com/process/beginWork.html) / [completeWork](https://react.iamkasong.com/process/completeWork.html)）：

```js
// performUnitOfWork
//   beginWork（递）：创建或复用子 fiber，返回 child
//   没有 child 了 → completeWork（归）
//   Host 在归的时候创建 DOM，再找 sibling；没有就 return 到父节点
```

`completeWork` 对 Host 会 `appendAllChildren`：把已经完成的子孙 DOM 挂到当前节点上。归到 root 时，内存里已经有一棵离屏 DOM 树。首屏 commit 往往只需把这棵树一次性插入容器。

**第 3 步，同位置比 type。** `reconcileChildren` 一边走新元素数组，一边走旧 fiber 链表（从 `wipFiber.alternate.child` 起）。

| 条件 | 动作 | `effectTag` |
| --- | --- | --- |
| 两边都有，且 `type` 相同 | 复用 `oldFiber.dom`，换新 props | `UPDATE` |
| 有新元素，type 不同或没有旧节点 | 新建 fiber，`dom: null` | `PLACEMENT` |
| 有旧 fiber，type 不同或没有新元素 | 旧节点要删 | `DELETION`（打在旧 fiber 上） |

```js
const sameType = oldFiber && element && element.type === oldFiber.type
if (sameType) {
  newFiber = { type: oldFiber.type, props: element.props, dom: oldFiber.dom,
    parent: wipFiber, alternate: oldFiber, effectTag: 'UPDATE' }
}
```

type 相同就复用 DOM。有新元素但对不上 type，就新建并标 `PLACEMENT`。旧 fiber 对不上，就在旧 fiber 上标 `DELETION`，推进 `deletions`。Didact 按位置比，故意不做 `key`。官方用 `key` 做同级匹配，实现在 `reconcileChildFibers`（`ReactChildFiber.js`），展开见 [09](./09-diff.md)。

**第 4 步，UPDATE 时改属性，而不是把节点拆掉。** `updateDom` 对比新旧 props：去掉消失的，写入新的。`on` 开头的走 `addEventListener` / `removeEventListener`。

```js
const isEvent = (key) => key.startsWith('on')
const isProperty = (key) => key !== 'children' && !isEvent(key)
// 旧的事件先 removeEventListener，新的再 addEventListener
// 普通属性：旧的没有了就清掉，新的不同就写上 dom[name]
```

**最容易记混：** 删除打在旧 fiber 上。commit 从 WIP 根往下走，新树上没有这些旧节点，所以要另存 `deletions`，commit 时先处理删除。

## 中级

你看到的「点按钮，数字变了，DOM 没有整颗换掉」，就是 UPDATE。你看到的「条件从 A 换成完全不同的标签，里面的输入状态没了」，就是 type 不同，旧的 DELETION，新的 PLACEMENT。

```jsx
function Counter() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>{n}</button>
}
```

点击之后，`setN` 会像 `render` 一样排一次从根开始的工作。队列怎么攒，在 [05](./05-function-components-and-hooks.md) 和 [10](./10-state-update.md)。调度器以后再跑 `workLoop`。Render 里 `reconcileChildren` 看见新旧都是 `button`，type 相同，复用原来的 DOM，标 `UPDATE`。这个阶段页面上仍是旧数字。`nextUnitOfWork` 空了才 `commitRoot`，`updateDom` 改文本。Fiber 的 `alternate` 指着上一棵 current 上的那个按钮，所以新旧 props 比得了。

若你把 `<button>` 换成 `<a>`，type 对不上。新 fiber 标 `PLACEMENT`，`dom` 先是空的，等 commit 再插入。旧按钮标 `DELETION`，放进 `deletions`，commit 一开始就 `removeChild`。这就是「换成另一种标签，里面没提升的状态会消失」：复用没发生，DOM 是新的。

若 render 在中途让出，你仍看见旧数字，看不见半个新按钮。这就是「render 可以停、commit 不停」在组件上的现象。双缓冲就是 `currentRoot = wipRoot`。发表之后，草稿纸变成新的正式稿，下一轮再以它为 alternate。

全局就这四个变量，已经能讲清 16 的主路径：`nextUnitOfWork`、`currentRoot`、`wipRoot`、`deletions`。真实根对象是 `FiberRoot`（`ReactFiberRoot.js`），上面还有 `pendingLanes`、`callbackNode`。教学里用模块级变量代替。事件方面，这段 `updateDom` 把 `onClick` 直接绑到节点上。官方长期是委托，17 起挂到根容器，见本章高级。

## 高级

两件读源码时才需要对齐的细节。现在记不住也能写页面。你只要记得：标在 render，DOM 在 commit。

第一，首屏不会给每个节点打 `Placement`。`mountChildFibers` 和 `reconcileChildFibers` 几乎是同一个工厂，差别是 `shouldTrackSideEffects`。更新（current 不是空）才打 `Placement` / `Deletion`。mount（current 是空）不打，否则每个节点都插入一次。首屏仍能出现，是因为 rootFiber 一开始就有 current（FiberRoot 上那棵空树），根走 `reconcileChildFibers`，只有根子树带一次 `Placement`。commit 把 complete 阶段拼好的离屏 DOM 一次插进容器。见 [卡颂 beginWork · effectTag](https://react.iamkasong.com/process/beginWork.html)。

第二，标记后来变成位。**≥16** 用 `flags`，可以同时带 `Placement`、`Update`、`Deletion`。教学代码用的是单个字符串 `effectTag`。**≥18** 还用 `subtreeFlags`：子节点把「我这棵子树有没有 effect」冒泡到父节点，commit 看见 0 就整枝跳过。16/17 还会在归的过程中把有副作用的节点串成 `effectList`（`firstEffect` / `lastEffect` / `nextEffect`），commit 只走这条链表。18 以后链表不如早期显眼，跳过干净子树的想法还在。Didact 每次 commit 都走完整棵树。

事件是另一件可以以后再记的事。教学代码把监听直接挂在节点上，`onClick` 会变成 `addEventListener('click', ...)`。真实 `react-dom` 长期是委托：16 挂在 `document`，17 改挂到根容器，这样同一页可以有多个 React 根。19 仍是根上委托，再把事件优先级映射到 Lane。

现在记不住 `subtreeFlags` 和委托挂在哪，也能写页面。你只要分得清：标是在 render 里打的，DOM 是在 commit 里改的。首屏为什么不是每个节点都插入一次，等你读到 `mountChildFibers` 再回来看第一点。

## 看完你应该能

- 说清 render 只在内存里打标，commit 才 `appendChild` / 改属性 / 删除。
- 对着 type 相同、type 不同、节点消失这三种情况，说出 UPDATE、PLACEMENT、DELETION。
- 解释删除标记为什么在旧 fiber 上，以及 `deletions` 为什么要单独存。
- 用「递 / 归」描述 `beginWork` 向下、`completeWork` 向上创建 host。
- 说明 current 和 WIP 靠 `alternate` 成对，commit 之后交换根指针。
