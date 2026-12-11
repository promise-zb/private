# React 源码从 0 到 1

这不是用法教程。用法在 [reactjs](../reactjs/README.md)。你已经会写组件。这套笔记只回答：你写下的 JSX、`setState`、列表，在源码里被哪一段接住。

读法是自顶向下，再落到代码：

1. **理念**（为什么要可中断）：CPU 掉帧 + IO 延迟 → 时间切片 / Suspense
2. **迷你实现**（怎么跑通）：[Didact](https://pomb.us/build-your-own-react/)
3. **真实架构**（官方怎么拆）：[《React技术揭秘》](https://react.iamkasong.com/) 的 Scheduler / Reconciler / Renderer
4. **当前主线**：facebook/react **19.2**（Lane、`use`、RSC、Activity）

卡颂那本书写到 **v17.0.0-alpha**（站点说明），Concurrent 后半（打断、batchedUpdates、Suspense）当时标的是未完成。理念、Fiber、「递/归」、commit 三子阶段、Diff、Update、Hooks 链表到今天仍然适用；入口 API、`effectTag` → `flags`、expirationTime → Lane、19 的 Flight 要以本笔记 6–8 章为准。

本仓库前端是 **React 19.2**。读源码以 [github.com/facebook/react](https://github.com/facebook/react) 的 `main` / `19.2.x` 为准。

建议：1（理念+地图）→ Didact 2–5 → 6 对照官方 → 9 Diff / 10 Update → 7–8。已经会 Fiber 的人可以从 [01](./01-version-timeline.md) 跳到 6，再补 9、10。

| 顺序 | 文档 | 内容 | 版本基线 |
| --- | --- | --- | --- |
| 1 | [架构时间线](./01-version-timeline.md) | 理念、15/16 分层、Stack → Fiber → Lane → RSC | 查阅 |
| 2 | [`createElement` 与递归 `render`](./02-createElement-and-render.md) | JSX、元素对象、第一次画到 DOM | 对应 **≤15** 心智 |
| 3 | [可中断循环与 Fiber](./03-concurrent-and-fibers.md) | 工作单元；Fiber 三层含义 | Fiber **≥16.0** |
| 4 | [Render / Commit 与调和](./04-commit-and-reconciliation.md) | 双缓冲、「递/归」、`effectList` | **≥16.0** |
| 5 | [函数组件与 `useState`](./05-function-components-and-hooks.md) | dispatcher、hooks 链表 | **≥16.8** |
| 6 | [Didact 对照真实源码](./06-map-to-real-source.md) | `beginWork` / `completeWork` 落点 | 16.8–17 |
| 7 | [React 18：Lane 与并发](./07-react-18-source.md) | Scheduler、Lane、commit 三子阶段 | **≥18.0** |
| 8 | [React 19 / 19.2](./08-react-19-source.md) | `use`、RSC、Actions、Activity | **19.0 / 19.2** |
| 9 | [Diff 算法](./09-diff.md) | 三条限制、单节点 / 多节点 | **≥16.0** |
| 10 | [状态更新](./10-state-update.md) | Update 链表、`setState`、优先级 | **≥16**；Lane **≥18** |

文中版本标记与用法笔记相同：

- **≥16.8**：该版本起源码里就有这条路径
- **仅 16.x / 17 书中写法**：后来被 Lane / flags 替换，读卡颂或老 tag 才看得到原字段名
- 迷你实现里的名字（`parent`、`effectTag`、`requestIdleCallback`）会标明真实源码里的对应物

[《React技术揭秘》](https://react.iamkasong.com/) 按理念篇 / 架构篇 / 实现篇排。本笔记不另起一套目录，把对应关系钉在这里：

| 卡颂 | 本笔记 |
| --- | --- |
| 理念：CPU / IO、时间切片 | [01](./01-version-timeline.md) |
| 老架构（15 两层）/ 新架构（16 三层） | [01](./01-version-timeline.md) |
| Fiber 心智、实现、工作原理 | [03](./03-concurrent-and-fibers.md)、[04](./04-commit-and-reconciliation.md) |
| 文件结构、JSX、调试 | [01](./01-version-timeline.md)、[02](./02-createElement-and-render.md) |
| render：`beginWork` / `completeWork` | [04](./04-commit-and-reconciliation.md)、[06](./06-map-to-real-source.md) |
| commit：before mutation / mutation / layout | [07](./07-react-18-source.md) |
| Diff：单节点 / 多节点 | [09](./09-diff.md) |
| 状态更新、Update、优先级、`setState` | [10](./10-state-update.md) |
| Hooks 理念、数据结构、`useState`/`useEffect` | [05](./05-function-components-and-hooks.md) |
| Concurrent：Scheduler、Lane | [07](./07-react-18-source.md) |
| （书未写完）打断、batchedUpdates、Suspense | [07](./07-react-18-source.md)、[08](./08-react-19-source.md) 的 `use` |

## 入门

把后厨想成一条传送带。你在前台只会点菜（写组件）。这套笔记看的是盘子经过哪几个窗口。入门只要看懂前两站，后面的窗口先记住名字。

第 1 步，[架构时间线](./01-version-timeline.md)，只要懂两道瓶颈。CPU：大树一次算完，超过一帧大约 16.6ms，页面就掉帧。IO：数据还在路上，界面要么空白要么闪一下 loading。时间切片对付 CPU，Suspense 对付 IO。再记住一张对照：15 是调和和改 DOM 交替做；16 起先在内存里算完，再一次性改 DOM。

第 2 步，[`createElement` 与递归 render](./02-createElement-and-render.md)，只要懂元素是一张普通纸条。JSX 编译成 `createElement`（17 起也可以是 `jsx()`）。纸条上主要是 `type` 和 `props`。第一次 `render` 按这张纸条递归建 DOM，建完一个就挂上页面。树一大，主线程要等递归结束才能响应点击。这就是 15 的卡顿从哪来。

这一层先别追 Lane、Hooks 链表、Diff 的第二趟。你能指着 `<h1>Hello</h1>` 说出「这是 `{ type, props }`，然后同步递归画到页面上」，入门就完成了。

停下来的标准可以再具体一点。

第 1 篇读完，你应能填这三格：15 的引擎叫 Stack Reconciler；16 把栈帧换成 Fiber；并发的默认入口是 18 的 `createRoot`。第 1 篇里的文件职责表，这一步只当目录。卡颂的理念篇对这一篇，架构篇对后面的 Fiber。

第 2 篇读完，你应能把一行 JSX 说成对象，并说出第一次画上页面的顺序：建节点、抄属性、递归子节点、`appendChild`。

```jsx
const element = <h1 title="foo">Hello</h1>
```

```js
{ type: 'h1', props: { title: 'foo', children: 'Hello' } }
```

树一大，这次递归不返回，点击就没机会插进来。这就是为什么后面要有 Fiber。做到这里就翻第 3 篇。

版本标记按两种来认。**≥16.8** 表示这条路径从该版本起就在。「仅 16.x / 17 书中写法」表示字段名后来换成了 Lane 或 `flags`，读卡颂或老 tag 才对得上原名。

迷你实现里的 `parent`、`effectTag`、`requestIdleCallback`，后文会标明源码里的对应物。教学名字和源码名字不要提前混背，读到那一篇再对。

## 初级

初级对应迷你实现的中段：把递归拆开，并且让函数组件能记住状态。看 [03](./03-concurrent-and-fibers.md)、[04](./04-commit-and-reconciliation.md)、[05](./05-function-components-and-hooks.md) 时，每篇只抓下面这一句。

第 3 步只要懂工作单元。Fiber 是堆上的一个节点，用 `child`、`sibling`、`return` 串成树。循环每次处理一个节点，做完可以问调度器要不要让出主线程。Didact 用 `requestIdleCallback` 演示让出；官方用独立的 `scheduler` 包，概念相同。

第 4 步只要懂两个阶段。Render 只在内存里建下一棵树，可以停。Commit 才改 DOM，不停。屏幕上那棵叫 current，正在算的叫 workInProgress，成对的节点用 `alternate` 互指。你点击之后数字没在 `setState` 那一行变，是因为改 DOM 发生在 commit。

第 5 步只要懂函数组件没有自己的 DOM。`type` 是函数时，children 来自「把函数执行一遍」。`useState` 的数据挂在这个 fiber 上，靠调用顺序和第几次对上号。条件里多写一个 Hook，顺序就错了。

```jsx
function Counter() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>{n}</button>
}
```

读到这里，你只要能把这段分成三句：按钮是 host 节点；`n` 住在 Counter 的 fiber 上；点击会排一次新的 render，commit 时才改按钮文字。

这三句分别交给三篇，不要揉成一篇背。

第 3 篇你要能画出 `child` / `sibling` / `return`。按钮在 Counter 下面，所以 Counter 的 `child` 指向按钮那条 fiber。第 4 篇你要能说出「新数字先写在内存里的标记上，commit 才写进按钮」。第 5 篇你要能说出「下一次 render 靠调用顺序找到同一个 hook」。`if` 里多写一个 `useState`，顺序就对不上，旧的 `n` 会安到别的挂钩上。

## 中级

中级是把迷你名字对上官方文件，并看清你写的列表和 `setState` 后来怎么变成 DOM 操作。顺序是 [06](./06-map-to-real-source.md) → [09](./09-diff.md) → [10](./10-state-update.md)。

第 6 步只要懂调用栈怎么对。开发构建里，你的函数组件出现在 `performUnitOfWork` → `beginWork` → `updateFunctionComponent` → `renderWithHooks` 下面。Didact 的 `parent` 在源码里叫 `return`，`dom` 叫 `stateNode`，`effectTag` 叫 `flags`。向下调和、向上创建 DOM，官方拆成 `beginWork` 和 `completeWork`。你在按钮上打断点，只要能在调用栈里认出这几个名字，这篇就读完了。

第 9 步只要懂 Diff 的三条限制：只比同级；`type` 不同就整棵子树换掉；`key` 用来声明「还是同一个」。没有 key 时，列表换位常常被当成「这个位置的类型变了」。中间插入一行、后面的输入框状态错位，先回到这三条，先别去翻完整的 `reconcileChildFibers`。

第 10 步只要懂更新是入队。`setState` 造一个 Update，挂到队列上，再让根被调度。下一轮 render 才把 payload 算进 state。同一轮事件里的多次 `setState` 会合成一次渲染。高优先级来了，当前算到一半的树丢掉重来，低优先级的更新还在队列里，稍后补算。你在 `setState` 下一行打印，仍是这一次 render 的值，因为信还在队列里。

串起来是七句，每句对应上面某一篇：

1. 元素就是 `{ type, props }`。JSX 编译成 `createElement`，或 17 起的 `jsx()`。
2. Fiber 把递归调用栈摊成链表，才能暂停。节点同时是架构、静态数据、工作单元。
3. Render 可打断，只在内存里打标。Commit 不可打断，这时才改 DOM。
4. 函数组件没有 DOM。hooks 挂在 fiber 的链表上，靠调用顺序对齐。
5. 真实 React 用 Lane 位掩码和调度器。教学里的 `requestIdleCallback` 只是「可以让出」的演示。
6. Diff 只比同级，靠 `key` 和 `type` 决定能不能复用 DOM。
7. 19 在同一套 Fiber 上加了 Thenable（`use`）、Flight（RSC）、表单 Action、Activity。

## 高级

高级两篇是 18 和 19，看 [07](./07-react-18-source.md) 和 [08](./08-react-19-source.md)。现在记不住也能写页面。你平时的 `useState`、props、列表，前面六篇加上 9、10 已经够用。

第 7 步只要懂入口和两套「谁先做」。并发的稳定入口是 `createRoot`。16 虽然已有 Fiber，`ReactDOM.render` 仍会把树同步走完。调度器按大约 5ms 的时间片让出主线程，内部用 `MessageChannel`。Lane 是另一套号码：31 位掩码，点击和 `startTransition` 可以同时挂在树上。Commit 再拆成 before mutation、mutation、layout、passive。所以 `useLayoutEffect` 赶在绘制前，`useEffect` 不挡首屏。你写页面时只要记得这两个 effect 的时机，位运算可以以后再看。

第 8 步只要懂「加在同一条路上」。19 没有换 Fiber。`use` 在 render 里读 Promise，没准备好就走和 Suspense 同一条抛出路径。RSC 的 Flight 传的是序列化元素树。Actions 把异步提交收成 transition。19.2 的 `<Activity>` 隐藏子树时留下 state 和 DOM，但会卸掉 effect。卡颂书里标成未完成的打断、batchedUpdates、Suspense，分别落在第 7 篇和第 8 篇的 `use`。

`apps/*` 跑的是浏览器 CSR + Vite，走 `react-dom/client` 的 `createRoot`。页面不会碰到 RSC / Flight。第 8 章仍然写 RSC，是为了读官方仓库和 Next 时对得上号。你在本仓库里搜 `'use server'` 不该有结果；要对 Flight，去官方的 `react-server` / `react-client`。

## 看完你应该能

- 按上面的表排出阅读顺序，并说出每一篇只要弄懂的那一句。
- 用自己的话讲清：元素是 `{ type, props }`，Fiber 让渲染可以暂停，Commit 才改页面。
- 指出卡颂哪一块对应本笔记的哪一篇，以及书里没写完的并发后半在 7、8 章。
- 说明本仓库是 19.2 的浏览器渲染，源码主线仍是 18 的 Lane 和调度器，RSC 要另看第 8 章。
