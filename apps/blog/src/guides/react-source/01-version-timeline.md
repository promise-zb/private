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

把上面的版本表想成地铁线路图。你要去某个站，先看这一站换了哪条轨道，不用把每站的时刻表背下来。React 要解决的是「大应用还要跟手」。人点一下，页面得尽快有反应。拖慢反应的只有表上那两行：算得太久（CPU），等得太久（IO）。

最小流程就三站：

```js
// 15：调和完一个节点就改 DOM，调用栈要一口气走完
// 16：节点改成 Fiber 链表，算的时候可以停下
// 18：createRoot 把「停下、以后再续」变成默认入口
```

官网那句「用 JS 构建能快速响应的大型 Web 应用」，读表时就落在这两道瓶颈上。时间切片把长任务切成大约 5ms 一片，把主线程还给布局和绘制。Suspense 让数据还在飞的时候，当前界面先多停一会儿，太久再显示 fallback。

瓶颈表的「用户感知」可以当检查项。页面掉帧，去 CPU 那行，再去版本表看当时的引擎能不能把长任务切开。界面空白或 loading 闪一下，去 IO 那行，答案是 Suspense，19 的 `use` 仍走这条。

15 的两层是交替的。调和完一个节点就改宿主，再回来调和下一个：

```js
// Reconciler：找出一个 li 的变化
// Renderer：立刻把这个 li 插进 DOM
// 再调和下一个 li
```

16 起改成三层，中间不再交替。render 全程在内存里，commit 才交给渲染器：

```js
// Scheduler：谁先做、做多久
// Reconciler：只打 Placement / Update / Deletion
// 整棵树的 render 结束之后
// Renderer：按标记改 DOM
```

`requestIdleCallback` 本可以充当调度器。官方不用它当主路径：兼容性差，切到后台标签页之后回调会变得极慢。自研的是 `packages/scheduler`。`react-reconciler` 与平台无关，`react-dom` 只是其中一种渲染器。

## 初级

**第 1 步，先读瓶颈表，再读版本表的前两行。** 15 的引擎叫 Stack Reconciler：调用栈就是工作栈。调和和渲染交替进行。一个 `li` 算完就插进 DOM，再算下一个。过程是同步的。若中途真能停下（15 实际不会），屏幕上会出现 `123` 变成 `223` 这种半截界面。Didact 里「边 `appendChild` 边走树」就是这个问题的教学版。

**第 2 步，16 这一行要连着 18 那一行读。** 16 把栈帧改成堆上的链表，结构名叫 Fiber。Hooks（16.8）把状态从 class 实例搬到 `fiber.memoizedState`，轨道没换。17 把事件委托挂到根上，JSX 改用新运行时，Lane 开始在内部试验。并发作为稳定默认行为，要到 18 的 `createRoot`。卡颂文里的 `unstable_createRoot` 就是这条路的实验名。16/17 的 `ReactDOM.render` 仍然会把树同步走完。

**第 3 步，调度表单独看「优先级」和「让出」两列。** Didact 没有优先级，用 `requestIdleCallback` 表示「浏览器闲了再叫我」。16 早期用一个数字 `expirationTime`，越早越急。18 换成 Lane：31 位掩码。一个数字很难同时表达「这棵树上既有点击，又有 transition」；位可以并存、合并，也可以被更高的位抢先。

**第 4 步，包和文件表当索引，不要当课文。** `react-reconciler` 与平台无关，`react-dom` 只是其中一种渲染器。同一套调和器还能驱动 `react-native` 和测试渲染器。Didact 把这两层写在一个文件里。打开仓库时，循环去 `ReactFiberWorkLoop.js`，向下去 `ReactFiberBeginWork.js`，向上去 `ReactFiberCompleteWork.js`，改 DOM 去 `ReactFiberCommitWork.js`。

读文件表时只练一次查找，不要通读。想知道「循环在哪」，打开 `ReactFiberWorkLoop.js`，搜 `performUnitOfWork`。想知道「函数组件在哪执行」，打开 `ReactFiberBeginWork.js`。想知道「DOM 在哪改」，打开 `ReactFiberCommitWork.js`。Hooks 在 `ReactFiberHooks.js`，Lane 在 `ReactFiberLane.js`。其余文件等你读到那一篇再回来。

**最容易记混：** 16 有 Fiber，就以为 16 已经会切片。表上「Fiber」和「默认并发入口」是两行。切片要 `createRoot`。16/17 的 `ReactDOM.render` 仍把树同步走完。卡颂文里的 `unstable_createRoot` 是 18 这条入口的实验名。

## 中级

你写的组件最后都会进这张线路图。下面这几行已经够把现象对上表：

```jsx
function Panel() {
  const [text, setText] = useState('旧')
  return <button onClick={() => setText('新')}>{text}</button>
}
```

点击之后，按钮文字不会在 `setText` 那一行立刻变成「新」。18 的 `createRoot` 把这次更新登记给调度器（表上的 Scheduler 那一层）。调和器只在内存里给 Fiber 打标记，屏幕上的 current 树先不动。等这一轮 render 结束，渲染器在 commit 里改 DOM，你才看见「新」。

若按钮里渲染了一大棵子树，16 的链表让循环有地方记住「做到哪了」。18 起默认大约每 5ms 看一眼要不要把主线程还回去，所以输入和动画还有机会插进来。15 的递归做不到这件事，调用栈要等整棵树返回。

数据还没回来时的空白或闪烁，走表上的 IO 那一行：Suspense，19 的 `use` 仍是这条。本仓库锁的是 react@19.2，Lane、work loop、Hooks 链表从 18 到 19.2 骨架没换。

双缓冲也在这条路上。current 是屏幕上那棵，workInProgress 是正在算的下一棵，`alternate` 把对应节点互指。Commit 成功后，根上的 current 指针一换，刚才的草稿纸变成新的正式稿。Didact 里的 `currentRoot` / `wipRoot` 就是这件事的教学版。

指针挂在哪，读源码时容易看错一层。根对象是 `fiberRootNode`，它指向 `rootFiber`。`current` 指针挂在 FiberRoot 上，不是挂在某个组件 fiber 上。mount 时会先创建一棵空的 current，所以 rootFiber 从一开始就有 `alternate`。后面 `beginWork` 才能走「更新打标」，而不是给每个新节点都打 `Placement`。细节见 [06](./06-map-to-real-source.md) 和卡颂讲的 beginWork。

Didact 对上的是 **16.8 的架构草图**：Fiber、可中断循环、函数组件、一个 `useState`。Lane、独立调度器、Suspense、RSC 都不在那篇文章里。所以版本表 18 和 19 那两行，不要拿 Didact 的变量名硬套。

## 高级

再往下才会用到的两件事，现在记不住也能写页面。

第一，Lane 为什么要换成位。`expirationTime` 是一个到期时刻。同一棵树上既有点击又有过渡时，一个数字排不出两件同时存在的事。Lane 用 31 位掩码：可以并存，可以按位合并，也可以被更高的位抢先。挑这一趟要算哪些位，看 `ReactFiberLane.js` 里的 `getNextLanes`。根怎么挂上调度器，看 `ReactFiberRootScheduler.js`。你写普通 `setState` 不用自己选位，入口会按当前上下文选。

```js
// 一个数字：点击和 transition 挤在同一个到期时刻里
// 位掩码：两种更新各占几位，可以同时挂在根上
// getNextLanes：这一趟只取出要算的那几位
```

第二，19 的新包和调和器仍是同一套引擎。`react-server` / `react-client` 负责 Flight 的编解码。`<Activity>`、`useEffectEvent` 仍挂在原来的 Fiber 上。本仓库的页面走 `createRoot`，平时打不开那两个 RSC 包。要看 19 加了什么，直接去 [08](./08-react-19-source.md)。

现在记不住也能写页面。文件表里的名字，用到哪篇再回来查。写按钮、列表、请求数据，不需要先记住 `subtreeFlags` 放在哪个文件。你只要能从版本表说出「自己站在 19.2，骨架是 18 的 Lane，结构是 16 的 Fiber」。

## 看完你应该能

- 用瓶颈表解释：算太久用时间切片，等太久用 Suspense。
- 指出 16 换上了 Fiber，并发的稳定入口要到 18 的 `createRoot`。
- 说出三层怎么分工：调度器决定何时做，调和器在内存里打标，渲染器在 commit 里改 DOM。
- 打开官方仓库时知道：循环、Hooks、Lane 各在哪个文件，RSC 在另外的包。
- 说明本仓库的 19.2 没有换掉 18 的 Fiber 和 Lane 骨架。
