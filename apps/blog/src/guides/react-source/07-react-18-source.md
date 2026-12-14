# 7. React 18 源码：Lane、Scheduler、`createRoot`

**18.0 稳定：2022-03。** Fiber 从 16 就在。可中断的并发渲染作为默认能力，是 18 通过新入口打开的。本仓库已经是 19，主路径仍是这一章的循环 + Lane。

用法（`createRoot`、`startTransition`）见 [reactjs/07](../reactjs/07-react-18-concurrent.md)。Update 对象怎么进队列见 [10](./10-state-update.md)。commit 每个子阶段改什么见 [04](./04-commit-and-reconciliation.md)。

## 入门

### 并发的稳定入口是 `createRoot`

它创建 `FiberRoot`，tag 为并发根，再 `updateContainer`。

```js
createRoot(container).render(<App />)
```

### 旧入口把 Fiber 同步走完

`ReactDOM.render` 走 LegacyRoot：节点已经是 Fiber，工作循环不询问让出。**19 删除了这个入口。**

| 入口 | 根的 tag | 循环 |
| --- | --- | --- |
| `ReactDOM.render` | LegacyRoot | `workLoopSync` |
| `createRoot` | ConcurrentRoot | 可以 `workLoopConcurrent` |
| `hydrateRoot` | 并发根，对接已有 DOM | 同一套调度 |

### Scheduler 管「何时做、做多久」

独立包是 `packages/scheduler`。到期回调进 `performConcurrentWorkOnRoot`。它的优先级数字和 Lane 不是同一套。

```js
// 调和器：ensureRootIsScheduled(root)
// 调度器：scheduleCallback(priority, performConcurrentWorkOnRoot)
```

### Lane 管「这一趟算哪些更新」

点击一盏灯，过渡另一盏灯，两盏可以同时亮，`getNextLanes` 只挑这一趟要算的那些位。

| 套号码 | 问题 |
| --- | --- |
| Scheduler 的 Immediate / UserBlocking / Normal | 任务多久过期、commit 有多急 |
| Lane 的 `SyncLane` / `TransitionLane` | render 时哪些 Update 被 fold 进去 |

### 时间片大约 5ms

`frameYieldMs` 留在一帧 16.6ms 里面，剩下的时间给布局和绘制。

```js
function workLoopConcurrent() {
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress)
  }
}
```

## 初级

### 调度器不用 `requestIdleCallback`

兼容性差，后台标签页里回调会变得极慢。`rAF` 又卡在绘制之前。默认用 `MessageChannel.postMessage` 把回调放进宏任务。

| 手段 | 位置 |
| --- | --- |
| `requestIdleCallback` | 不在主路径 |
| `requestAnimationFrame` | 绘制前，不适合「画完再继续算」 |
| `MessageChannel` | 主路径 |
| `setTimeout` | 没有 `MessageChannel` 时退回；嵌套 `0` 有 4ms 下限 |

### 任务放在两个小顶堆里

`timerQueue` 放还没到开始时间的任务，`taskQueue` 放已就绪的，每次取最早过期的那个。

```js
// scheduleCallback 按优先级算出 expirationTime
// startTime 未到 → timerQueue
// 到了 → taskQueue
// 循环取出 expiration 最早的任务执行
```

### 调度器优先级和过期时间是固定的数量级

数字越小越急。commit 包在 Immediate 里，所以提交过程不再让出。

| Scheduler 优先级 | 过期（卡颂书中数量级） |
| --- | --- |
| Immediate | `-1`（已经过期，立刻跑） |
| UserBlocking | ~250ms |
| Normal | ~5000ms |
| Low | ~10000ms |
| Idle | 几乎永不过期 |

### `shouldYield` 看这一片已经跑了多久

超过大约 5ms 就返回真。浏览器支持 `isInputPending` 时，有点击在等也会提前让出。

```js
function shouldYieldToHost() {
  const elapsed = getCurrentTime() - startTime
  if (elapsed < frameInterval) return false
  // 有输入在等，或这一片已经够长
  return true
}
```

### 并发循环没做完就把回调再交回去

返回值是同一个 `performConcurrentWorkOnRoot` 时，调度器把它接着排，这就是时间片后续跑。

| 回调返回 | 含义 |
| --- | --- |
| 自身 | 这棵树还没 render 完，下一片继续 |
| `null` | 这一趟结束，可以 commit 或没有剩余工作 |

### Lane 是 31 位掩码

文件是 `ReactFiberLane.js`。JavaScript 按位运算只有 31 个可用的正位。位数越小越急，相邻若干位可以组成一批。

```js
includesSomeLane(a, b) // (a & b) !== 0
mergeLanes(a, b)       // a | b
removeLanes(set, x)    // set & ~x
```

### 一个数字表达不了「两件事同时挂着」

16 的 `expirationTime` 是到期时刻，取更早的那个就会把另一件挤掉。Lane 用位并存。

| | `expirationTime` | Lane |
| --- | --- | --- |
| 形状 | 一个数字，越早越急 | 31 位里的若干位 |
| 同时存在 | 难，两件更新合成一个时刻 | `pendingLanes` 可以同时有点击和 transition |
| 这一趟算谁 | 比数字 | `getNextLanes` 取出子集 |
| 没算到的 | 容易和「当前这个时刻」缠在一起 | 留在别的位上，下一趟再取 |

### 常见 Lane 对上你写的 API

名字在 18 和 19 里整理过，读源码以当前文件为准，角色是这些。

| Lane | 典型来源 |
| --- | --- |
| `SyncLane` | 离散输入：click、keydown、change |
| `InputContinuousLane` | 连续输入：drag、mousemove、scroll |
| `DefaultLane` | 不在事件、也不在 transition 里的 `setState`，例如 timeout |
| `TransitionLanes` | `startTransition` / `useDeferredValue` |
| `RetryLanes` | Suspense 数据回来后的重试 |
| `IdleLane` | 空闲时的预渲染 |
| `OffscreenLane` | 隐藏子树，Activity 的 hidden 走这类低优先级 |

## 中级

### 一次点击从选 Lane 走到 commit

同一事件里的多次 `setState` 进同一条 Lane，调度器只醒来一次。

```jsx
function Panel() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>{n}</button>
}
```

| 步骤 | 函数 |
| --- | --- |
| 1 | `requestUpdateLane`：这次点击多半是 `SyncLane` |
| 2 | Update 挂到队列，位并进 fiber 和根的 `pendingLanes` |
| 3 | `ensureRootIsScheduled` |
| 4 | `performConcurrentWorkOnRoot` 或同步那条，`getNextLanes` |
| 5 | `workLoopConcurrent` / `workLoopSync` 里 `beginWork` |
| 6 | `commitRoot` |

### 根上的几组位各管一种状态

都在 FiberRoot 上，用同一套按位合并。

| 字段 | 含义 |
| --- | --- |
| `pendingLanes` | 还没算完的更新 |
| `suspendedLanes` | 被 Suspense 挂起、先别算 |
| `pingedLanes` | 数据到了，挂起的那些位可以再试 |
| `expiredLanes` | 等太久，抬到必须做完 |
| `entangledLanes` | 必须和某一位一起算，避免同一次交互撕成两半 |
| `finishedLanes` | 这一趟 render 已经算完、等 commit 的位 |

### `getNextLanes` 挑最高的那一组

同步位在时先做同步。transition 有多批时，按批取，不把所有低优先级合成一大块。

```js
const nextLanes = getNextLanes(root, NoLanes)
const exitStatus = renderRootConcurrent(root, nextLanes)
```

### 饿死保护把旧的低优先级抬高

一直被点击打断的 transition，到期后进入 `expiredLanes`，下一趟用同步循环做完，避免永远 commit 不了。

| 情况 | 处理 |
| --- | --- |
| 刚来的点击 | 丢掉进行中的低优先级 WIP，先做点击 |
| 低优先级等太久 | `markStarvedLanesAsExpired` |
| 过期之后 | 走 `workLoopSync`，中间不让出 |

### Transition 是一组可以让出的位

`startTransition` 里的 `setState` 走 `TransitionLanes`，调度优先级是 Normal，点击的 `SyncLane` 可以插进来。

```jsx
startTransition(() => {
  setText(input)
})
```

| | 点击里的 `setState` | `startTransition` 里的 `setState` |
| --- | --- | --- |
| Lane | `SyncLane` | `TransitionLanes` 里的一条 |
| 调度 | 尽快，提交前做完 | Normal，大约数秒才过期 |
| 被打断 | 自己通常就是高的 | 可以丢掉 WIP，更新还在队列里 |

### `useTransition` 多一个 pending 标志

它内部占用一个 hook 槽记住是不是还有未提交的过渡，包进去的更新仍走 transition 那组 Lane。

```jsx
const [isPending, startTransition] = useTransition()
```

### `useDeferredValue` 先提交旧值

新值走低优先级的一趟，高优先级渲染时这个 hook 仍返回上一份，等那一趟做完再变成新值。

| 渲染 | 返回值 |
| --- | --- |
| 紧急的那一趟 | 上一次的值 |
| 过渡那一趟 | 这一次传入的值 |

### Commit 的四段和绘制的关系

整段 `commitRoot` 在 Immediate 里跑完，passive 的函数体被再排一次，所以它落在绘制之后。

| 子阶段 | 典型工作 | 和绘制 |
| --- | --- | --- |
| before mutation | `getSnapshotBeforeUpdate`；登记 flush passive | DOM 仍是旧的 |
| mutation | Placement / Update / Deletion | 正在改宿主 |
| layout | `useLayoutEffect`、`componentDidMount` / `Update`、新 ref | 新 DOM，还没 paint |
| passive | `useEffect` | Normal 优先级，paint 之后 |

```js
// commitBeforeMutationEffects
// commitMutationEffects
// commitLayoutEffects
// scheduleCallback(Normal, flushPassiveEffects)
```

## 高级

### 自动批处理来自「同一条 Lane 只调度一次」

18 起 timeout、Promise、原生事件里的多次 `setState` 也进同一批，`ensureRootIsScheduled` 发现根已经排过就不再多排一个任务。

| 环境 | 多次 `setState` |
| --- | --- |
| 17 的合成事件 | 一批 |
| 17 的 `setTimeout` / Promise | 各自渲染 |
| 18 的 `createRoot` | 这些地方都一批 |
| `flushSync` | 摘出这一次，走同步 Lane |

### `flushSync` 强制同步位

它把回调里的更新收成 `SyncLane` 并立刻走完 commit，用来在绘制前读到 DOM。

```js
flushSync(() => {
  setN(1)
})
// 这里 DOM 已经是 1
```

### Suspense 沿 fiber 向上找边界

组件或框架抛出 thenable 时，`throwException` 在 `ReactFiberThrow.js` 里找到最近的 Suspense，子树改成 fallback。

| 步骤 | 结果 |
| --- | --- |
| 抛出 promise | 当前渲染这条枝停住 |
| 找到 `<Suspense>` | 这一次 commit 画 fallback |
| promise 完成 | `pingSuspendedRoot`，位从 suspended 变成 pinged |
| 再 render | `RetryLanes` 上重试，`beginWork` 再进子树 |

### 流式 SSR 是同一件事的服务端版本

先吐 fallback 的 HTML，后续块再替换。客户端 `hydrateRoot` 按同一套 Fiber 对上。本仓库的 Vite 页面不走这条。

| API | 位置 |
| --- | --- |
| `renderToPipeableStream` | Node |
| `renderToReadableStream` | Web Streams |
| `hydrateRoot` | 浏览器，对接这段 HTML |

### 并发渲染可能把外存读成两半

render 会跑到一半被丢掉。若在渲染期间直接读一个会被别人改掉的变量，后一次重渲染可能和已提交的 UI 对不上。`useSyncExternalStore` 用 `getSnapshot` 把读取固定成一次快照，快照变了就用同步更新改正。

```js
const snapshot = useSyncExternalStore(subscribe, getSnapshot)
// getSnapshot 在同一次渲染里必须返回稳定结果
```

### `useId` 按树的路径生成

同一棵树在服务端和客户端走出相同的兄弟顺序，id 就对得上，不依赖一份全局自增在两次环境里碰巧相同。

```jsx
const id = useId()
```

### `useInsertionEffect` 比 layout 更早

CSS-in-JS 在这里把样式插进文档，之后 layout 才能量到新样式。它不适合发起 `setState`。

| Hook | 相对绘制 |
| --- | --- |
| `useInsertionEffect` | layout 之前 |
| `useLayoutEffect` | 绘制前 |
| `useEffect` | 绘制后 |

### 根上记住调度器的回调身份

`callbackNode` 和 `callbackPriority` 用来判断「已经为这组 Lane 排过队没有」，避免同一批更新排两个任务。

```js
function ensureRootIsScheduled(root) {
  const nextLanes = getNextLanes(root, NoLanes)
  const schedulerPriority = lanesToSchedulerPriority(nextLanes)
  if (root.callbackPriority === schedulerPriority) return
  scheduleCallback(schedulerPriority, performConcurrentWorkOnRoot.bind(null, root))
}
```

### 同步位不进时间片

`includesSyncLane` 时走 `scheduleSyncCallback(performSyncWorkOnRoot)`，在当前这一轮事件末尾把 `workLoopSync` 跑完再绘制。

| 下一组 Lane | 怎么跑 |
| --- | --- |
| 含 `SyncLane` | `performSyncWorkOnRoot`，`workLoopSync` |
| 其余 | `scheduleCallback`，`workLoopConcurrent` |
| commit | 无论哪一种，`commitRoot` 都是 Immediate |

### 开发环境故意渲染两次，用来模拟丢掉重做

Strict Mode 下 render 可以跑很多次，commit 才是你看得见的那一次，组件函数和 reducer 都要能重入。

```js
// 并发：低优先级 WIP 可能整棵作废
// Strict Mode：提前把「跑两次」做给你看
```

## 看完你应该能

- 说明 `createRoot` 才打开默认的可中断循环，旧的 `ReactDOM.render` 会把 Fiber 同步跑完。
- 说出调度器用大约 5ms 的时间片和 `MessageChannel`，任务放在 `timerQueue` 和 `taskQueue`，commit 走 Immediate。
- 用「位可以并存」对照 `expirationTime`，并举出点击、连续输入、默认更新、transition 是不同的位。
- 把一次 `setState` 按 `requestUpdateLane`、`pendingLanes`、`getNextLanes`、work loop、commit 的顺序讲完。
- 说明高优先级会丢掉当前 WIP，低优先级的位还在根上，等太久会被抬到同步。
- 说出 `startTransition` 和 `useDeferredValue` 走哪一组 Lane，以及 passive 为什么在绘制之后。
