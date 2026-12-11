# 10. 状态更新

对应 [卡颂第六章](https://react.iamkasong.com/) 实现篇「状态更新」。Didact 的 `setState` 是：把 action 推进数组，再从根排一次工作（[05](./05-function-components-and-hooks.md)）。官方把「一次更新」做成 Update 对象，接成链表或环，再按优先级决定这一轮算不算它。16 用 expirationTime，**≥18** 用 Lane。

卡颂书里的入口还是 `ReactDOM.render` / `this.setState`。19 只保留 `createRoot().render`。class 的 `setState` 仍在，新代码走 Hooks。内部入队的方式还在。

## 入门

`setState` 像往信箱里塞一封信，不是当场把告示牌上的字刮掉重写。下一班邮差（下一次 render）才拆信，按信里的内容算出新的 state，再交给调和，最后在 commit 里改页面。

你在 `setState` 下一行读到的，仍是这一次 render 的值。信还在箱子里。没有「立刻改 `this.state`」这条路。payload 要等下一轮 `processUpdateQueue` 才 fold 进 `memoizedState`。

顺着箭头看，每一步对应你能观察到的一件事：

1. 触发。`root.render`、`this.setState`、`useState` 的 dispatch，最后都变成「某个 fiber 上多了一条 Update」。
2. 创建。对象上有 `payload`（新状态或函数）、`lane`（这一次有多急）、`next`（队列里的下一条）。
3. 入队。class 接到 `fiber.updateQueue`，函数组件接到 `hook.queue`。入队本身不改屏幕。
4. 登记根。`pendingLanes` 并上这条 lane，`ensureRootIsScheduled` 让调度器知道这棵树有活。
5. 计算。render 里 class 走 `processUpdateQueue`，函数组件走 `updateReducer`。这时组件函数才看到新值。
6. 提交。commit 改 DOM。你看见按钮文字变了，是这一步，不是第 1 步。

```js
// 触发（render / setState / dispatch）
//   → 创建 Update { payload, lane, next }
//   → 接到 fiber.updateQueue 或 hook.queue
//   → 根 pendingLanes 并上这条 lane
//   → ensureRootIsScheduled
//   → render 时 processUpdateQueue / updateReducer
//   → commit 才改 DOM
```

## 初级

**第 1 步，看清 Update 上有什么。** class 组件在 `ReactFiberClassUpdateQueue.js`。概念上是：

```js
const update = {
  lane,
  tag, // UpdateState / ReplaceState / ForceUpdate / CaptureUpdate
  payload, // setState 的对象或函数；render 的元素
  callback, // setState 的第二个参数
  next: null,
}
```

`fiber.updateQueue` 上是环形链表。`shared.pending` 指向最后一次入队的节点，它的 `next` 指向这一批的第一个。插到环上是 O(1)，不用走到链表尾巴。函数组件的 hook 上也有 `queue.pending`，同样是环。

环在 render 时要剪开，否则会转个不停：

1. 从 `pending` 找到这一批的头，把环拆成一条链。
2. 按当前 `renderLanes` 过滤。lane 不在这趟里的 Update 留在 `baseQueue`。
3. 命中的 payload 按顺序 fold 进 `memoizedState`。

高优先级的点击可以先收完并 commit。过渡那几张单还在 `baseQueue` 里，并没有被扔掉。这就是「高优先级先生效，低优先级的 payload 稍后补算」。Didact 的数组做不到按车道跳过。

`useState` 就是这样一个 `useReducer`：payload 是函数就 `payload(state)`，否则把它当作新的 state。class 的 `payload` 还可以是一部分 state。tag 用来区分 `UpdateState`、`ReplaceState`、`ForceUpdate`、`CaptureUpdate`。`callback` 是 `setState` 的第二个参数，在 commit 之后调用。

**第 2 步，render 时把环剪开，再按这一趟的车道过滤。** 上面三步就是全部。Lane 不在这趟里的 Update 跳过，等这次高优先级 commit 完再算。

**第 3 步，不同 API 进同一条流水线。** 差别只是入队点。

| API | 入队点 | 备注 |
| --- | --- | --- |
| `root.render(element)` | HostRoot 的 `updateContainer` | 18+ 替代 `ReactDOM.render` |
| `this.setState` / `this.forceUpdate` | class fiber 的 `enqueueUpdate` | payload 是部分 state 或函数 |
| `useState` / `useReducer` 的 dispatch | `dispatchSetState` / `dispatchReducerAction` | 队列空且新值和当前值相同，可以不调度 |
| 事件里多次 `setState` | 同一 Lane，合并成一次 render | 18 起 timeout / Promise 里也批；17 只有事件里批 |

`dispatchSetState` 有一条 eager 路径：队列是空的，并且算出来的 `eagerState` 和当前 state 一样，就不再调度。`flushSync` 强制走同步 Lane，绕开批处理。

render 时的 fold 可以想成收银。这一趟 `renderLanes` 是「现在收哪些单」。单子上的 lane 不在这趟里，就留在 `baseQueue`，下次再收。在这趟里的，按队列顺序算进 `memoizedState`。高优先级的点击可以先收完并 commit，过渡那几张单还在箱子里，并没有被扔掉。

**最容易记混：** 批处理合并的是「渲染次数」。同一次事件里写 `setN(n + 1)` 两次，两次闭包读到的都是这一次 render 的 `n`，不会变成加 2。要按上一张单的结果接着算，写成 `setN(c => c + 1)`，render 时才会沿队列 fold。`setState` 下一行立刻读 `n`，读到的仍是这一次渲染的值。

## 中级

点击按钮时，你看到的延迟和合并，都发生在入队和调度，不发生在 JSX 那一行。

```jsx
function Counter() {
  const [n, setN] = useState(0)
  return (
    <button
      onClick={() => {
        setN((c) => c + 1)
        setN((c) => c + 1)
      }}
    >
      {n}
    </button>
  )
}
```

两次 `setN` 都调用 `dispatchSetState`。它们带上同一条 Lane（这次点击多半是同步那一档），Update 接在 hook 的环上。`ensureRootIsScheduled` 发现根已经排过，调度器只醒来一次。render 时 `updateReducer` 把两条函数依次应用到 state 上，`n` 加 2。然后 `beginWork` 里的 `reconcileChildren` 拿新元素去做 Diff（[09](./09-diff.md)），按钮 type 没变，打更新标记。commit 才改按钮上的文字。

`requestUpdateLane` 看当时的执行上下文：离散输入（click）走向高优先级或 Sync；包在 `startTransition` 里走 Transition Lane；普通 `setState` 走 Default Lane。对齐 [07](./07-react-18-source.md)。同一事件里 Lane 相同，所以只醒一次，这就是批。18 把批从「仅合成事件」扩到其它地方，内部仍是「同 Lane 的 Update 挂在同一条队列上」。

若一个低优先级的渲染算到一半，用户又点击了，WIP 丢掉。点击这条先算、先 commit。低优先级那些 Update 还在 queue 里，高优先级 commit 之后再开一趟 render 把它们算完。等太久会过期，被抬到同步，防止永远轮不上。你感觉「过渡里的大更新让路给了点击，过一会儿大更新还是出现了」，就是这条。半成品 fiber 不会和点击结果拼在一起。

和 Didact 比，差在队列和「算不算这一趟」：

| Didact | 官方 |
| --- | --- |
| 模块级数组 `hook.queue` | fiber 或 hook 上的环 |
| 每次 `setState` 从根把整棵树重做 | 有 Lane 才进这趟 `renderLanes`，bailout 可跳过子树 |
| 中途又来更新就扔掉 WIP 从头来 | 同优先级合并；高优先级打断后，低优先级的 Update 仍在队列里 |
| 教学里主要是函数形式的 action | class 还有 replace、以及 Error Boundary 用的捕获更新 |

`root.render(element)` 走的是 HostRoot 的 `updateContainer`，payload 是那棵新元素，不是组件里的 `useState`。它和按钮的 `setN` 最后都变成「根被调度」。区别是入队点：一个在根上，一个在 hook 的 `queue.pending` 上。

## 高级

两件读 19 源码和查 bug 时才需要的细节。现在记不住也能写页面。函数形式的 `setState`、别在渲染期间乱改外部变量，日常就够。

第一，书和现在的入口名字不一样。卡颂演示的是 `ReactDOM.render` 触发的 HostRoot 更新，以及 class `setState` 的函数。读 19 时去搜 `updateContainer`、`dispatchSetState`、`enqueueConcurrentHookUpdate`。class 的 `processUpdateQueue` 还在；函数组件的平行逻辑在 `updateReducer`。别把 `legacyRenderSubtreeIntoContainer` 当成主路径。

第二，开发环境 Strict Mode 会把某些 render 跑两遍，用来模拟打断之后重做。updater 函数可能执行两次，它必须是纯的。`setCount(c => c + 1)` 可以。`setCount(c => { window.x++; return c + 1 })` 会把外部变量改乱。你在控制台看到数字加了两次、外部计数却跳了四下，先检查函数里有没有副作用，再去怀疑队列丢了更新。

`flushSync` 会强制走同步 Lane，把这一次从批处理里摘出来。能不用就不用。它存在，是因为有的测量必须在浏览器绘制前看到 DOM。日常点击不需要它。

现在记不住 `baseQueue` 和 `shared.pending` 的环怎么接，也能写页面。你记住三句：更新是入队；函数形式按顺序 fold；同一条 Lane 里多次 `setState` 合成一次渲染。

把这一章和 Diff 接起来就是整条更新。Update 算出新的元素树，`beginWork` 里调和子节点，Diff 打 flags，commit 改 DOM。中间任何一次「屏幕还是旧的」，都说明还停在入队或 render，还没进 commit。

你在组件里可以这样自查。

下一行读到旧值：更新还在队列里。同一次点击写了两次函数形式的 `setState`，屏幕只跳一次、数字加二：两条 Update 进了同一条 Lane，render 时按顺序 fold。过渡里的大列表先让路给点击、过一会儿又出现：低优先级的 Update 还在队列里，高优先级 commit 之后补算。

这三句对上的分别是入队、同一条 Lane 上的批处理、以及高优先级打断后的补算。

写页面时先用这三句解释现象，再决定要不要打开 `ReactFiberHooks.js`。调度器和 Diff 的细节在第 7 篇和第 9 篇，这一篇只负责「更新怎么进队列、什么时候被算进去」。

## 看完你应该能

- 把 `setState` 说成「入队，下次 render 再算」，并解释下一行为什么还是旧值。
- 说出 Update 上有 payload 和 lane，队列是一个环，render 时按这一趟的 Lane 过滤。
- 区分同一批里的 `setN(n + 1)` 和 `setN(c => c + 1)`：前者读的是这一次渲染的 `n`。
- 说明多次 `setState` 进同一条 Lane 时，调度器只渲染一次。
- 讲清高优先级会丢掉算到一半的树，低优先级的更新还在队列里，稍后补算。
