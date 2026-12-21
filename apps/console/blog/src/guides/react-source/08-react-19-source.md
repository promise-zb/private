# 8. React 19 / 19.2 源码

**19.0 稳定：2024-12。19.2：2025-10。** 本仓库锁 **19.2**。

调和器骨架仍是第 7 章的 Fiber + Lane + Scheduler。19 是在这套机器上接了几块新能力：**Thenable（`use`）**、**Flight（RSC）**、**Actions**，以及 19.2 的 **Activity / `useEffectEvent`**。用法见 [reactjs/08](../reactjs/08-react-19.md)。

[《React技术揭秘》](https://react.iamkasong.com/) 停在 **17.0.0-alpha**。读完卡颂后用这一章接上：`use` 把「等数据」从框架抛出 promise，收进了核心；Flight 是第三种线上载荷；Activity 是 Offscreen 的稳定 API。Fiber、Lane、commit 那几段没有换。

## 入门

19 没有翻修公路。Fiber 还是那条路，Lane 还是车道。新开的是路边的服务区：有的服务区负责「数据还没到就先歇一下」（`use`），有的负责「表单提交也走过渡车道」（Actions），有的负责「这个标签页先藏起来，但包还留着」（Activity）。

服务端组件是另一趟班车：人在服务端上车，带到浏览器的是一份打包好的元素说明（Flight），不是 HTML，也不是组件源码。

你在浏览器里写的按钮，仍走 `createRoot` 这条已经认识的路。`use`、表单 Action、Activity 是路边的服务区，车子还是 Fiber。只有当你打开的文件属于 `react-server` 或 `react-client`，才是在看 Flight 那趟班车。本仓库的页面进不了那两个包。

```js
const data = use(promise)
// promise 还在路上：抛出去，最近的 Suspense 显示 fallback
// 已经到了：把结果交给组件，继续往下渲染
```

上面这三行就是最小的暂停。promise 还在飞，render 抛出它，最近的 Suspense 画出 fallback，屏幕上是等待界面。promise 到了，再按 Retry Lane 渲染一次，`use` 把结果交给组件，组件 return 的元素才进入 diff 和 commit。这和 `setState` 改同一个按钮的文字不是同一条现象：一个是整块换成 fallback 再换回来，一个是同一个节点更新 props。

## 初级

**第 1 步，先认仓库里多出来的包。** 浏览器里的页面主要仍是 `react`、`react-dom`、`react-reconciler`。

| 包 | 职责 |
| --- | --- |
| `react` | `use`、`cache`、`Activity`、`useActionState`、`useOptimistic`、`useEffectEvent` |
| `react-dom` | 表单 Action、`useFormStatus`、metadata、`preload`、resume 预渲染 |
| `react-reconciler` | Thenable、Offscreen / Activity、Hooks dispatcher 的新分支 |
| `react-server` | 服务端把组件树编成 Flight 流 |
| `react-client` | 客户端解开 Flight，接成客户端组件的 fiber |
| `react-server-dom-webpack` 等 | 和打包器约定模块 id、`'use client'` 边界 |

**第 2 步，`use` 读的是 Thenable。** **≥19.0。** 它可以写在条件里，因为它走的是 Thenable 协议，不是 hooks 链表上的固定槽位。这和 `useState` 的顺序规则不同。

源码大致在 `ReactFiberThenable.js`，以及 Hooks dispatcher 里的 `use`：

1. Promise 还 pending：当前 fiber 抛出这个 thenable，和 Suspense 同一条 `ReactFiberThrow` 路径。
2. 最近的 `<Suspense>` 显示 fallback。Promise 登记成 wakeable，resolve 后按 Retry Lane 再 render。
3. 已经 resolve：`use` 返回结果，组件继续往下走。

因此每次 render 都 `fetch()` 一个新 Promise，会反复进入 fallback。你在组件函数顶上直接写 `use(fetch(url))`，父组件再渲染一次，又是一个新的 Promise，Suspense 会再次显示 fallback。框架用 `cache()` 或模块级 Map 把同一个请求并成一份。RSC 里 `cache()` 的生命周期，19.2 可以用 `cacheSignal` 感知结束。

Context 也能 `use(SomeContext)`。内部转到读 context，不抛出。所以 `use` 有两条路：读 Promise 可能暂停，读 context 只是取值。你在条件里调用 `use(promise)` 是允许的，因为它不靠 hook 链表的槽位。旁边的 `useState` 仍然要保持次数不变。

**第 3 步，分清三种「页面从哪来」。** CSR、SSR、RSC 共用 Fiber，差别是在哪执行、线上传什么。

| 模式 | 跑在哪 | 线上传什么 |
| --- | --- | --- |
| CSR | 浏览器 | 无（JS 自己建树） |
| SSR | 服务端出 HTML，浏览器 hydrate | HTML 字符串 |
| RSC | 服务端组件在服务端执行 | **Flight 载荷**（序列化元素树） |

服务端组件不能用 `useState`、`useEffect`、浏览器 API。它可以直接 `await` 数据、碰密钥。产物默认不进客户端 JS 包。把这三条分开记：

- 状态和 effect 依赖客户端 fiber 上的 hook，以及后面的 DOM。服务端组件没有这条。
- `await` 和密钥留在服务端。浏览器包里默认看不到这段模块。
- `'use client'` 标出边界。这边的模块才打进浏览器，成为客户端组件的 fiber。

服务端传来的树里，客户端组件的位置是占位加引用。客户端再把这块接上。编码在 `packages/react-server/src/ReactFlightServer.js`，解码在 `packages/react-client/src/ReactFlightClient.js`。本仓库是 Vite + qiankun 的 SPA，没有 Flight 运行时。不要在 `apps/console/main` 里写 `'use server'`。

把一次 `use(promise)` 按时间摊开，以后对源码就按这个顺序找：

1. 组件执行到 `use`。Hooks dispatcher 里的实现看到 thenable 还没完成。
2. 当前 fiber 抛出这个 thenable。和组件自己抛出 promise 一样，进 `ReactFiberThrow`。
3. 最近的 `<Suspense>` 把子树换成 fallback。这次会 commit，所以你看得到等待界面。
4. Promise 登记成 wakeable。resolve 之后用 Retry Lane 再调度一次 render。
5. 再次执行到 `use`。这次返回结果，不再抛出。组件的 return 进入普通 diff。

`use(SomeContext)` 在第 2 步就分岔：它去读 context，不抛出，所以没有 fallback。

条件里可以写 `use`，是因为这条协议不占 hook 链表的固定槽位。`useState` 仍占槽位，次数变了就会对错。

**最容易记混：** `use(promise)` 看起来像 Hook，却可以写在条件分支里。`useState` 仍然必须保持调用顺序。把 `use` 放进 `if` 是协议允许的；把 `useState` 放进 `if` 仍会把挂钩对错。

## 中级

你在客户端写的组件，19 仍然走第 7 章那条路：`setState` 入队，调度器按 Lane 挑选，`beginWork` 调和，commit 改 DOM。19 新增的是「这次更新从哪来」和「等数据时怎么暂停」。

```jsx
function Panel() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>{n}</button>
}
```

这个按钮的点击还是一次普通更新，不经过 Flight。数字变化仍发生在 commit。若你把读数据换成 `const data = use(promise)`，render 进行到这一行时，promise 未完成就会抛出，最近的 Suspense 显示出 fallback。promise 完成后按 Retry Lane 再跑一遍 render，`use` 这次返回数据，组件的 return 才进入 diff。这就是你看到的「先是等待界面，数据到了整块换成内容」，而不是按钮那种「同一个节点改文字」。

表单再往前一步。`<form action={fn}>` 或 `useActionState` 把这次提交标成 transition 一类：可以打断，并带 pending。`useFormStatus` 从最近的 form fiber 读 pending。`useOptimistic` 在同一条 transition 里先改一条乐观队列，action 结束后对回真实 state。函数带 `'use server'` 时，浏览器不跑函数体，而是发请求调用服务端导出。SPA 里用不带 `'use server'` 的 async `action` 仍然合法：只走客户端 pending，不碰 RSC。`useActionState` 在 `ReactFiberHooks.js` 附近，本质是 reducer 加上挂起标记，和 `useState` 同一套 hook 链表，多了 action 队列。

ref 也更贴近你写的 props。19 起函数组件的 `ref` 出现在 `props.ref`，不必再包一层 `forwardRef`。调和器不再把函数组件的 ref 从 props 里剥掉。class 仍有自己的 ref 路径。你把 ref 传到函数组件上，在子组件里读 `props.ref`，这就是 19 的接法。

另外两件和「页面上突然多出来的标签」有关，仍然走 host 配置，不另起调和器。客户端渲染 `<title>` / `<meta>` 时，`react-dom` 把它们提升到 `document.head`。`preload` / `prefetchDNS` 是资源提示，给框架在 render 时插入 hint。本仓库的业务组件很少直接写这些。

表单那条再对一下你看到的 pending。提交瞬间按钮进入等待，是 transition 那条 Lane 还没 commit 完真实结果。`useOptimistic` 先让界面显示猜测值，action 结束再对回队列里算出来的 state。整个过程里 Fiber 的 begin / complete / commit 没有换，变的是更新被标成可打断，并且多了一条乐观队列。

## 高级

19.2 还有两件，现在记不住也能写页面。日常的 state、列表、请求，用 `useState` 和 Suspense 的心智就够。

第一，`<Activity>`。对外叫 Activity，内部长期叫 Offscreen（`ReactFiberOffscreenComponent.js` 一类文件）。两种 mode：

| mode | 行为 |
| --- | --- |
| `visible` | 正常显示，effect 挂载，更新按普通 Lane |
| `hidden` | 子树隐藏，保留 state 和 DOM，effect cleanup，更新降到空闲 Lane |

`{show && <A />}` 会卸掉 fiber，state 就没了。只写 CSS 隐藏时，effect 还在跑。Activity 是「节点留着，副作用拆掉」。实现上是给子树挂 Offscreen fiber：hidden 时 `childLanes` 走低优先级，commit 时对 effect 走卸载，节点不删。适合标签页、返回时还要表单和滚动位置。隐藏时界面上像 `display: none`，但定时器和订阅会停。

第二，`useEffectEvent`。它把「像事件、但碰巧从 Effect 里触发」的函数从依赖数组里拆出去。每次 render 更新内部 ref 到最新闭包，函数身份保持稳定。只在定义它的组件或 Hook 的 Effect 里调用，不要当 prop 传来传去。`eslint-plugin-react-hooks` 会查。别为了消掉提示把什么都包进去。

同期还有几条，写 SPA 时很少碰到：Performance Tracks 向浏览器性能面板上报调度轨道；`react-dom/server` 的 `resume` / `resumeAndPrerender` 把预渲染接着流式补完；RSC 的 `cache()` 可以用 `cacheSignal` 在作用域结束时 abort；`useId` 前缀调整为 `_r_`。React Compiler 是编译期自动插入 memo，不改 Fiber 算法，也不在 `react-reconciler` 里。本仓库没有强制开启。

从 16 到 19.2，主干没有换。读新文件之前先在脑子里过一遍：

```js
// 元素 { type, props }                 一直都在
// Fiber：child / sibling / return      ≥16.0
// beginWork / completeWork / commit    ≥16.0
// Hooks 链表挂在 memoizedState         ≥16.8
// Lane + Scheduler + createRoot        ≥18.0
// use / Flight / Actions               ≥19.0
// Activity / useEffectEvent / resume   ≥19.2
```

19 的新文件大多是这条主干上的 tag 分支和服务端协议。现在记不住 Activity 的 mode 名字和 `useEffectEvent` 的限制，也能写页面。隐藏一块 UI 你仍可以用条件渲染，只是 state 会卸掉；要留下状态再去查 Activity。Effect 里需要最新闭包时，先把依赖写对，再考虑 `useEffectEvent`。

19 拿掉的旧路径，读老文章时会对不上：`ReactDOM.render` / `hydrate`、字符串 ref、旧 Context（`childContextTypes`）、函数组件 `defaultProps` 的运行时。参数默认值代替 `defaultProps`。对照 Didact 时，`Didact.render(element, container)` 对应 18 以前的入口。用 19 的脑子翻译，写成 `createRoot(container).render(element)`。

## 看完你应该能

- 说明 19 仍是 Fiber + Lane，`use`、Flight、Actions、Activity 是加在这套机器上的。
- 讲清 `use(promise)`：没完成就走 Suspense 那条抛出路径，完成后返回结果。
- 区分 CSR、SSR、RSC 线上分别传什么，并知道本仓库的 SPA 不跑 Flight。
- 说出 Activity 隐藏时留下 state 和 DOM，同时会卸掉 effect。
- 指出函数组件的 ref 在 `props.ref` 上，`Didact.render` 对应到 19 要写成 `createRoot`。
