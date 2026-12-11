# 7. React 18 源码：Lane、Scheduler、`createRoot`

**18.0 稳定：2022-03。** Fiber 从 16 就在。可中断的并发渲染作为默认能力，是 18 通过新入口打开的。本仓库已经是 19，主路径仍是这一章的循环 + Lane。

用法（`createRoot`、`startTransition`）见 [reactjs/07](../reactjs/07-react-18-concurrent.md)。这里只讲源码怎么接。

## 入门

18 之前，厨房接到订单就一口气做完，哪怕前台又喊了一声「先做那盘」。18 的调度器像一位会看表的领班：手上这单最多做大约 5ms，时间到了就把灶台让出来；若新来的是急单，先做急单，慢单等会儿重做。

Lane 是灶台上的灯号。点击一盏灯，过渡另一盏灯。两盏可以同时亮。领班每次只挑这一趟要做的灯。

```js
createRoot(container).render(<App />)
```

内部会创建 `FiberRoot`，`tag` 为 ConcurrentRoot，再 `updateContainer`。旧 `ReactDOM.render` 走 LegacyRoot：底层仍是 Fiber，工作循环却同步跑完，没有时间片，也不能被 transition 抢占。**19 删除了 `ReactDOM.render`。** 现在读源码以 `createRoot` 为准。SSR 对称的是 `hydrateRoot`；流式 SSR 是 `renderToPipeableStream`（Node）和 `renderToReadableStream`（Web Streams）。

同一个 `<App />`，换入口，现象就不一样。`createRoot` 把根登记成并发根，调度器可以在大约 5ms 后把主线程还回去，`startTransition` 里的更新可以被点击抢走。LegacyRoot 即使节点已经是 Fiber，while 循环也不询问 `shouldYield`，所以 16/17 的页面感觉仍是「点一下就同步算完」。

你在本仓库里看到的入口是 `react-dom/client` 的 `createRoot`。读 `packages/react-dom/src/client/ReactDOMRoot.js` 时，只要找到它如何建 `FiberRoot` 并调用 `updateContainer`。后面的时间片和 Lane 是调度器和调和器的事，不在这个文件里展开。流式 SSR 的两个函数这一步知道名字即可，Vite 的页面渲染不走它们。

## 初级

**第 1 步，调度器做两件事：时间切片，和按优先级排队。** 独立包是 `packages/scheduler`。React 把「这个 root 有活」登记进去，到期回调 `performConcurrentWorkOnRoot`。对齐 [卡颂 · Scheduler](https://react.iamkasong.com/concurrent/scheduler.html)。它的优先级数字和 React 自己的 Lane 不是同一套。

浏览器一帧里，JS 能插的位置大致是：宏任务，清完微任务，`rAF`，重排重绘，然后才是 `requestIdleCallback`。官方不用 `requestIdleCallback`：兼容性差，后台标签页里回调会变得极慢。`rAF` 卡在绘制之前。调度器用 `MessageChannel.postMessage` 把回调放进宏任务（没有就退回 `setTimeout`）。嵌套的 `setTimeout(0)` 有 4ms 下限，MessageChannel 没有。

默认时间片 `frameYieldMs` 大约 5ms。一帧 16.6ms 里留给布局和绘制。跑久了会按帧率微调。任务过期按调度器优先级算：

| Scheduler 优先级 | 过期（卡颂书中数量级） |
| --- | --- |
| Immediate | `-1`（已经过期，立刻跑） |
| UserBlocking | ~250ms |
| Normal | ~5000ms |
| Low | ~10000ms |
| Idle | 几乎永不过期 |

`commitRoot` 包在 `runWithPriority(Immediate, …)` 里，所以 commit 是同步的、最高那一档。内部两个小顶堆：`timerQueue` 放还没到开始时间的任务，`taskQueue` 放已就绪的，每次取最早过期的那个。

**第 2 步，并发循环就是会让出的 Didact `workLoop`。** 没干完时，回调返回自己，调度器把同一条任务接着排，这就是切片后续跑。过期或必须同步的 Lane 走 `workLoopSync`，中间不调用 `shouldYield`。

```js
function workLoopConcurrent() {
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress)
  }
}
```

**第 3 步，Lane 是 31 位掩码。** 文件是 `packages/react-reconciler/src/ReactFiberLane.js`。[卡颂 · lane 模型](https://react.iamkasong.com/concurrent/lane.html) 用赛车道比喻：31 位就是 31 条赛道，位数越小越靠内、优先级越高。相邻若干位组成一批。`Lanes` 是一组，`Lane` 是其中一条。

16 的 `expirationTime` 是一个数字，很难表达「树上同时挂着点击和 transition」。位可以并存、按位或合并、按最高有效位先做。三个需求：能表示不同优先级；能表示同一档里有多批；计算是位运算，所以便宜。

```js
includesSomeLane(a, b) // (a & b) !== 0
mergeLanes(a, b) // a | b
removeLanes(set, x) // set & ~x
```

低优先级占用的位更多（Transition 一大段，Sync 只有 1 位）：低优先级更容易被打断、积压，需要更多槽。书里的 `SyncBatchedLane`、`InputDiscreteLanes` 等名字在 18/19 有过整理，读源码以当前文件为准。

| Lane | 典型来源 |
| --- | --- |
| `SyncLane` | 离散输入：click、keydown、change |
| `InputContinuousLane` | 连续输入：drag、mousemove |
| `DefaultLane` | 普通 `setState`（不在 transition 里） |
| `TransitionLane` | `startTransition` / `useDeferredValue` |
| `RetryLane` | Suspense 数据回来后的重试 |
| `IdleLane` | 隐藏子树、空闲时预渲染 |

**最容易记混：** 调度器的 Immediate / UserBlocking，和 Lane 的 `SyncLane` / `TransitionLane`，是两套号码。前者决定任务何时过期、commit 有多急；后者决定这一趟 render 算哪些更新。

## 中级

一次点击里的 `setState`，在源码里走的是这条路径。你看到的「同一事件里写了三次 setState，只渲染一次」，就是它们进了同一条 Lane，调度器只醒来一次。18 的自动批处理把这件事从合成事件扩到 timeout 和 Promise。

```jsx
function Panel() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>{n}</button>
}
```

1. `requestUpdateLane` 看当前是不是在事件里、是不是 `startTransition`。这次点击多半是 `SyncLane`。
2. 更新挂到 fiber 的 `updateQueue`，该 Lane 并进 fiber 和根的 `pendingLanes`。
3. `ensureRootIsScheduled`（`ReactFiberRootScheduler.js`）把 root 交给调度器。
4. 回调进 `performConcurrentWorkOnRoot`，`getNextLanes` 选出这一趟要算的子集，`workLoopConcurrent` 里 `beginWork` 调你的组件。
5. `completeWork` 创建或复用 DOM，冒泡 flags。然后 `commitRoot`：`commitBeforeMutationEffects`、`commitMutationEffects`（改 DOM）、`commitLayoutEffects`（`useLayoutEffect`、ref）、`commitPassiveMountEffects`（`useEffect`，绘制之后）。

按钮上的数字在 mutation 那段才变。整段 commit 拆开之后，每一段都有固定的理由：

| 子阶段 | 典型工作 | 为何在这一段 |
| --- | --- | --- |
| **before mutation** | `getSnapshotBeforeUpdate`；给 `useEffect` 调度，还没执行 | DOM 还是旧的，快照对得上旧 UI |
| **mutation** | 按 Placement / Update / Deletion 改 DOM，卸旧 ref | 真正碰宿主 |
| **layout** | `useLayoutEffect`、`componentDidMount` / `Update`、赋新 ref | DOM 已是新的，但还没 paint |
| **passive** | `useEffect` 的 create / destroy | Normal 优先级，不挡首屏绘制 |

`useLayoutEffect` 能读到新布局，是因为它在绘制前的 layout 段。`useEffect` 不挡首次绘制，是因为它被排到 passive。卡颂把前三段叫 before mutation / mutation / layout。18 起还有绘制之后的 passive。`componentWillXXX` 在 Fiber 下可能随 render 重跑，所以标成 `UNSAFE_`。需要旧界面快照的逻辑改到 before mutation，这段同步，只走一次。

`useEffect` 分三步。before mutation 里 `scheduleCallback(flushPassiveEffects)`。layout 之后把 root 记到 `rootWithPendingPassiveEffects`。回调里才真正遍历执行。必须赶在绘制前的事放在 `useLayoutEffect`。`useInsertionEffect`（**≥18**）比 layout 还早，给 CSS-in-JS 插样式，卡颂书里还没有。

更高优先级到来时，当前 WIP 丢掉，先做高的，再重做低的。抢占是丢弃，半截 fiber 不会和点击的结果合并。等太久的低优先级会被抬到同步，避免一直被点击打断、永远 commit 不了。这就是饿死保护。

Strict Mode 在开发环境故意渲染两次，就是在模拟「render 被丢掉重来」。所以 render 可以跑很多次，commit 才是你看得见的那一次。双缓冲仍是 `current` 和 `alternate`。并发下同一根可能多次 render 才成功 commit，中间那几次被作废，用户仍看着上一次 commit 的界面。

18 的自动批处理也来自 Lane。同一次事件里多次 `setState`，还有 18 起 timeout / Promise 里的多次 `setState`，进同一条 Lane，调度器只排一次 render。你看到「三次 setState 只刷一次屏幕」，对上的是 `ensureRootIsScheduled` 没有为同一批再醒一次。

## 高级

两件写普通页面可以先不背的细节。现在记不住也能写页面。点击、`setState`、`useEffect` 的时机，初级和中级已经够用。

第一，Suspense 在调和器里的位置。你可以按「看见 fallback」来记：

1. 组件抛出 promise，或框架包了一层再抛。
2. `ReactFiberThrow.js` 顺着 fiber 向上，找到最近的 `<Suspense>`。
3. 该子树改成 fallback。这次 commit 之后，你看见等待界面。
4. 重试登记到 `RetryLane`。Promise 完成后再走一遍 `beginWork`。
5. 流式 SSR 是同一想法的服务端版本：先吐 fallback HTML，后续 chunk 替换。客户端 `hydrateRoot` 按同一套 Fiber 对上。

本仓库的 Vite SPA 不走流式 SSR。浏览器里用 `<Suspense>` 包一层懒加载，仍然会进 `ReactFiberThrow.js`。现在记不住 `RetryLane` 这个名字也能写页面。你只要知道：未完成的数据抛出去，最近的边界显示 fallback。

第二，18 新 Hook 都落在 `ReactFiberHooks.js` 附近。对照你已经见过的现象：

| Hook | 你看到的现象 |
| --- | --- |
| `useTransition` | 包在里面的更新走 Transition Lane，点击还能插进来 |
| `useDeferredValue` | 先用旧值 commit，新值走低优先级 |
| `useId` | 按树路径生成 id，服务端和客户端对得上 |
| `useSyncExternalStore` | 用 `getSnapshot` 防止并发渲染撕出两半画面 |
| `useInsertionEffect` | 比 layout 更早，给 CSS-in-JS 插样式 |

`useSyncExternalStore` 存在，是因为并发 render 可能跑到一半被丢掉。期间若直接读可变外存，屏幕上会留下不一致的快照。卡颂书里还没有 `useInsertionEffect`。

`ReactFiberWorkLoop.js` 很长，里面同时有同步、并发、错误恢复、Suspense、hydration、DevTools。抓住三个函数即可：`ensureRootIsScheduled`、`performUnitOfWork`、`commitRoot`。卡颂书里没写完的打断、批处理、Suspense，就在 `shouldYield`、Lane 抢占、18 的自动批处理、`ReactFiberThrow.js`。19 的 `use` 和 RSC 见 [08](./08-react-19-source.md)。

## 看完你应该能

- 说明 `createRoot` 才打开默认的可中断循环，旧的 `ReactDOM.render` 会把 Fiber 同步跑完。
- 说出调度器用大约 5ms 的时间片和 `MessageChannel`，commit 走立即执行。
- 用「位可以并存」解释 Lane，并举出点击和 transition 是不同的位。
- 把一次 `setState` 按顺序讲到 commit 的 mutation，并说出 `useEffect` 在绘制之后。
- 说明高优先级会丢掉当前算到一半的树，低优先级的更新稍后重做。
