# 1. 架构时间线与仓库地图

用法 API 的时间线在 [reactjs/01](../reactjs/01-version-timeline.md)。这里只记调和器怎么演进，以及打开 [facebook/react](https://github.com/facebook/react) 时该进哪个包。理念对齐 [卡颂《React技术揭秘》理念篇](https://react.iamkasong.com/preparation/idea.html)（书中源码基线 **17.0.0-alpha**）。

先把表留在这里。表后面的四层只教你怎么读，不用一次背完。

| 瓶颈 | 用户感知 | React 的解 |
| --- | --- | --- |
| **CPU** | 大树一次递归算完，超过一帧 **16.6ms**（60Hz），JS 和 GUI 线程互斥，掉帧 | **时间切片**：每片大约 **5ms**（`frameYieldMs`），把长任务拆开，把主线程还给布局/绘制 |
| **IO** | 网络回来之前界面要么空白要么 loading 闪一下 | **Suspense / 过渡**：先在当前界面多停一小会儿请求数据；太久再显示 fallback。19 的 `use` 仍走这条 |

| 版本 | 时间 | 引擎 | 一句话 |
| --- | --- | --- | --- |
| ≤15 | 2016 前 | **Stack Reconciler** | 同步递归，调用栈就是工作栈；树一大就卡主线程 |
| **16.0** | 2017-09 | **Fiber** | 把栈帧改成堆上的链表节点；为可中断渲染铺路 |
| 16.8 | 2019-02 | 同一套 Fiber | Hooks：状态从 class 实例搬到 fiber.memoizedState |
| 17 | 2020-10 | 同一套 Fiber | 事件委托挂到根；JSX 新运行时；内部开始用 Lane 试验 |
| **18.0** | 2022-03 | Fiber + **Lane** + 默认并发入口 | `createRoot`；`requestIdleCallback` 早就不在主路径 |
| **19.0** | 2024-12 | 同一套 + **Flight / `use`** | RSC 稳定；Actions；ref 当普通 prop |
| **19.2** | 2025-10 | 同一套 | `<Activity>`、`useEffectEvent`、部分预渲染 resume |

| 时期 | 优先级怎么表达 | 让出主线程 |
| --- | --- | --- |
| Didact / 教学 | 无优先级 | `requestIdleCallback` |
| 16 早期 Fiber | `expirationTime`（一个数字，越早越急） | Scheduler（后来独立成包） |
| **≥18** | **Lane**：31 位掩码，多种更新可并存 | `packages/scheduler`，默认 **~5ms** 时间片，用 `MessageChannel` 续跑 |

和渲染相关的包：

- `react/`：对外 API，`createElement`、Hooks、Activity、`use`
- `react-dom/`：浏览器渲染器，`createRoot`、DOM 属性、事件、SSR
- `react-reconciler/`：Fiber、work loop、`beginWork` / `completeWork` / commit
- `scheduler/`：优先级队列 + 时间片
- `react-client/`：RSC 客户端，解 Flight 流
- `react-server/`：RSC 服务端，序列化组件树
- `react-server-dom-*`：接 webpack / turbopack 的 Flight 绑定

调和器里最常打开的文件（路径相对于 `packages/react-reconciler/src/`）：

| 文件 | 职责 |
| --- | --- |
| `ReactFiber.js` | Fiber 节点构造 |
| `ReactFiberWorkLoop.js` | `performUnitOfWork`、同步/并发 work loop、进入 commit |
| `ReactFiberBeginWork.js` | 向下：调组件函数、调和子节点 |
| `ReactFiberCompleteWork.js` | 向上：创建 host 实例、冒泡 `subtreeFlags` |
| `ReactFiberCommitWork.js` | 真正改 DOM / 跑 layout 与 passive effect |
| `ReactFiberReconciler.js` | 对渲染器暴露的 `updateContainer` 等 |
| `ReactFiberHooks.js` | `useState` / `useEffect` / `use` 的 dispatcher |
| `ReactFiberLane.js` | Lane 常量与 `getNextLanes` |
| `ReactFiberRootScheduler.js` | 根节点如何挂到 Scheduler |

`react-dom` 侧入口：**≥18** 看 `packages/react-dom/src/client/ReactDOMRoot.js`（`createRoot`）。

## 入门

### 两道瓶颈对上用户能看见的卡顿

算太久占住主线程，等太久则界面还没有内容可画。

| 你在页面上 | 去哪一行 |
| --- | --- |
| 输入、滚动、动画掉帧 | CPU：长任务超过大约 16.6ms |
| 先白屏，数据到了再闪一下 loading | IO：Suspense，19 的 `use` 仍走这条 |

### 一帧里 JS 和绘制互斥

浏览器要等当前这段 JS 返回，才做布局和绘制，点击也排在后面。

```js
// 60Hz 时一帧大约 16.6ms
// 这段里若一直在递归 render，布局和点击都进不来
```

### 时间切片切的是 CPU

长任务被拆成大约 5ms 一片，片与片之间把主线程还给浏览器。

```js
// frameYieldMs ≈ 5
// 一片结束 → 布局 / 绘制 / 输入
// 下一片从上次停下的 Fiber 继续
```

### Suspense 对付的是 IO

数据还在飞的时候，当前界面先留着，等太久再换上 fallback。

```js
// 请求未完成：最近的 Suspense 显示 fallback
// 请求完成：再渲染一次真实子树
```

### 最小三站只看引擎

版本表前几行先认「工作放在哪」，入口和优先级后面再对。

```js
// 15：调用栈就是工作栈
// 16：工作栈换成堆上的 Fiber
// 18：createRoot 默认允许做到一个节点就让出
```

## 初级

### 15 是调和和宿主交替

一个节点算完就改 DOM，再回来算下一个，调用栈要整段走完。

```js
// Reconciler：找出一个 li 的变化
// Renderer：立刻把这个 li 插进 DOM
// 再调和下一个 li
```

### 中途停下会露出半截界面

15 实际不会在递归中途把主线程让出去；若硬停，屏幕上会留下改到一半的 DOM。

| 已经做完的 | 还没做的 |
| --- | --- |
| 列表前几个 `li` 已 `appendChild` | 后面的 `li` 仍是旧的或还没有 |
| 用户看见 `123` 变成 `223` 这种半截 | 点击要等递归返回才有机会 |

### 16 把栈帧换成链表

Fiber 从 **16.0** 就在，节点用指针串起来，循环可以记住做到哪一个。

```js
// child / sibling / return 代替「函数还没返回」
// 暂停时只要留下当前这个节点
```

### 16 有 Fiber，默认仍可能同步走完

并发作为稳定默认行为，要到 **18.0** 的 `createRoot`。

| 入口 | 循环 |
| --- | --- |
| 16/17 的 `ReactDOM.render` | 底层已是 Fiber，while 仍把树走完 |
| 卡颂文里的 `unstable_createRoot` | 18 这条入口的实验名 |
| `createRoot` | 可以按时间片让出 |

### Hooks 换的是状态放哪

**16.8** 把状态从 class 实例搬到 `fiber.memoizedState`，调和器仍是同一套 Fiber。

```js
// class：实例上的 this.state
// 函数组件：fiber.memoizedState 指向 hooks 链表
```

### 17 换的是外壳

事件委托、JSX 运行时、内部试验中的 Lane，都还跑在同一套 Fiber 上。

| 变化 | 落点 |
| --- | --- |
| 事件委托挂到根容器 | `react-dom` |
| JSX 新运行时 `jsx` / `jsxs` | `react` 包 |
| Lane 开始在内部试验 | 稳定默认仍要等 18 |

### 调度表的两列要分开读

「有多急」和「怎么把主线程还回去」在不同时期不是同一个字段。

| 时期 | 优先级 | 让出 |
| --- | --- | --- |
| Didact | 没有 | `requestIdleCallback` |
| 16 早期 | `expirationTime`，一个数字，越早越急 | 后来独立的 Scheduler |
| **≥18** | Lane，31 位可以并存 | `MessageChannel`，大约 5ms |

### 文件表当索引

打开仓库时按职责进文件，循环、向下、向上、改 DOM 不在同一个文件。

| 想找 | 文件 |
| --- | --- |
| 循环 | `ReactFiberWorkLoop.js` 里的 `performUnitOfWork` |
| 函数组件怎么执行 | `ReactFiberBeginWork.js` |
| DOM 怎么创建 | `ReactFiberCompleteWork.js` |
| DOM 怎么改 | `ReactFiberCommitWork.js` |
| Hooks | `ReactFiberHooks.js` |
| Lane | `ReactFiberLane.js` |

## 中级

### 16 起改成三层，中间不再交替

Scheduler 决定何时做，Reconciler 只在内存里打标，Renderer 在 commit 里改宿主。

```js
// Scheduler：谁先做、做多久
// Reconciler：Placement / Update / Deletion
// 整棵树的 render 结束之后
// Renderer：按标记改 DOM
```

### 调和器不绑定浏览器

`react-reconciler` 通过宿主配置驱动 `react-dom`，同一套循环还能驱动别的渲染器。

| 包 | 这一层做什么 |
| --- | --- |
| `scheduler` | 任务队列和时间片 |
| `react-reconciler` | Fiber、`beginWork`、`completeWork`、commit 编排 |
| `react-dom` | `createRoot`、DOM、事件、SSR |
| `react` | `createElement`、Hooks、`use`、Activity |

### 一次点击对上三层

按钮文字变掉，发生在渲染器动手的那一段，`setState` 那一行只是登记。

```jsx
function Panel() {
  const [text, setText] = useState('旧')
  return <button onClick={() => setText('新')}>{text}</button>
}
```

| 步骤 | 层 |
| --- | --- |
| `setText` 把更新登记给根 | Scheduler 稍后醒来 |
| 调和器给 Fiber 打标记 | 屏幕上的 current 先不动 |
| commit 改 DOM | 这时才看见「新」 |

### 大子树对上「链表 + 时间片」

16 的指针让循环有地方记住做到哪；18 起默认大约每 5ms 看一眼要不要让出。

```js
// 15：调用栈要等整棵树返回
// 16：可以在节点之间停下，默认入口仍常走完
// 18：createRoot 下 shouldYield 为真就停
```

### 双缓冲的指针挂在根上

`current` 指针在 FiberRoot 上，它指向 `rootFiber`，组件 fiber 上的 `alternate` 是成对的另一份。

```js
// fiberRoot.current → 屏幕上的 rootFiber
// rootFiber.alternate → 正在算的那一棵
// mount 时就有一棵空的 current
```

### Didact 对的是 16.8 的草图

教学实现里有 Fiber、可中断循环、函数组件和一个 `useState`。

| Didact 里有 | 版本表后两行才有 |
| --- | --- |
| `child` / `sibling` / 工作循环 | Lane |
| 一个 `useState` | 独立调度器的 5ms 时间片 |
| `requestIdleCallback` | Suspense、RSC |

### 本仓库锁在 19.2

Lane、work loop、Hooks 链表从 18 到 19.2 仍是这套骨架，页面入口是 `createRoot`。

```js
// 读循环：ReactFiberWorkLoop.js
// 读 19 加了什么：08
// RSC 的包：react-server / react-client
```

## 高级

### `requestIdleCallback` 不在主路径上

浏览器空闲回调在后台标签页里会变得极慢，官方用自己的调度包。

| 方案 | 结果 |
| --- | --- |
| `requestIdleCallback` | Didact 用来演示「可以让出」 |
| `packages/scheduler` | 主路径，`MessageChannel` 续跑 |
| 大约 5ms 的 `frameYieldMs` | 一帧 16.6ms 里留出布局和绘制 |

### `expirationTime` 是一个到期时刻

16 早期用一个数字表示「越早越急」，同一时刻挤不下两件都还要保留的更新。

```js
// 一个数字：点击和 transition 挤在同一个到期时刻里
// 位掩码：两种更新各占几位，可以同时挂在根上
// 算法展开见 07，这里只认版本表那一行
```

### Lane 用 31 位是因为按位运算的宽度

JavaScript 的按位运算落在 32 位有符号整数上，可用的是 31 位。

| 操作 | 在版本表里的角色 |
| --- | --- |
| 并存 | 点击和 transition 各占几位 |
| 合并 | 根上的 `pendingLanes` 收齐这一轮 |
| 挑一趟 | `getNextLanes` 取出要算的那几位 |

### 19 的新包仍接在同一套引擎上

Flight 的编解码在另外的包里，调和器继续用 Fiber 接客户端那一段。

| 包 | 架构位置 |
| --- | --- |
| `react-server` | 把服务端组件树编成 Flight |
| `react-client` | 解开 Flight，接成客户端组件的 fiber |
| `react-server-dom-*` | 和打包器约定模块 id、边界 |
| `react-reconciler` | 浏览器里的 Fiber 主路径 |

## 看完你应该能

- 用瓶颈表解释：算太久用时间切片，等太久用 Suspense。
- 指出 16 换上了 Fiber，并发的稳定入口要到 18 的 `createRoot`。
- 说出三层怎么分工：调度器决定何时做，调和器在内存里打标，渲染器在 commit 里改 DOM。
- 打开官方仓库时知道：循环、Hooks、Lane 各在哪个文件，RSC 在另外的包。
- 说明本仓库的 19.2 没有换掉 18 的 Fiber 和 Lane 骨架。
- 把 `expirationTime`、Lane、`requestIdleCallback`、Scheduler 按版本表的两列对上号。
