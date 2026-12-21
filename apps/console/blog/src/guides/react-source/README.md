# React 源码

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

机制按章分开放，读的时候对这张索引，同一套字段只在它的主章里展开：

| 机制 | 主章 |
| --- | --- |
| JSX、`ReactElement` 的 `type` / `props` / `key` / `ref` | [02](./02-createElement-and-render.md) |
| 旧的递归 `render` 为什么停不下来 | [02](./02-createElement-and-render.md) |
| Fiber 上的常见字段 | [03](./03-concurrent-and-fibers.md) |
| 工作循环、做到一个节点可以让出 | [03](./03-concurrent-and-fibers.md) |
| `current` 与 `workInProgress` 双缓冲 | [04](./04-commit-and-reconciliation.md) |
| `beginWork` / `completeWork` | [04](./04-commit-and-reconciliation.md)、[06](./06-map-to-real-source.md) |
| commit 的 mutation、layout、passive | [04](./04-commit-and-reconciliation.md)、[07](./07-react-18-source.md) |
| 同类型复用、`key`、列表 diff | [09](./09-diff.md) |
| Hooks 链表、dispatcher | [05](./05-function-components-and-hooks.md) |
| `useState` 的 update 队列、批处理 | [10](./10-state-update.md) |
| bailout | [06](./06-map-to-real-source.md) |
| Lane、对照 `expirationTime` | [07](./07-react-18-source.md) |
| Scheduler 时间切片 | [07](./07-react-18-source.md) |
| 并发根、`startTransition` | [07](./07-react-18-source.md) |
| `use`、Activity、Server Components 在架构里的位置 | [08](./08-react-19-source.md) |

## 入门

### 先看两道瓶颈

大应用跟手与否，只卡在算得太久和等得太久。

| 瓶颈 | 你看见的 | 后面哪一章接 |
| --- | --- | --- |
| CPU | 大树一次算完，超过一帧大约 16.6ms，点击没机会进来 | [01](./01-version-timeline.md)、[03](./03-concurrent-and-fibers.md) |
| IO | 数据在路上，界面空白或 loading 闪一下 | [01](./01-version-timeline.md)、[08](./08-react-19-source.md) 的 `use` |

### 第 1 篇只记换轨

[架构时间线](./01-version-timeline.md) 用来认「这一站引擎换了没有」。

```js
// 15：调和完一个节点就改 DOM，调用栈要一口气走完
// 16：节点改成 Fiber 链表
// 18：createRoot 把「停下、以后再续」变成默认入口
```

### 第 2 篇只记纸条

[`createElement` 与递归 render](./02-createElement-and-render.md) 用来认元素和第一次画上页面。

```jsx
const element = <h1 title="foo">Hello</h1>
```

```js
{ type: 'h1', props: { title: 'foo', children: 'Hello' } }
```

### 递归不返回，点击就插不进来

树有多深，这次调用栈就有多深，浏览器要等整段递归结束才处理下一次点击。

```js
// 建节点 → 抄属性 → 递归每一个 child → appendChild
// 最外层 render 返回之前，这一帧的 JS 不结束
```

### 版本标记怎么认

路径从哪一版就在，和字段名后来被换掉，是两种标记。

| 标记 | 意思 |
| --- | --- |
| **≥16.8** | 该版本起源码里就有这条路径 |
| **仅 16.x / 17 书中写法** | 后来换成 Lane 或 `flags`，读卡颂或老 tag 才对得上原名 |

### 教学名字先别和源码名字混背

迷你实现里的 `parent`、`effectTag`、`requestIdleCallback`，到对应那一篇再对真实字段。

```js
// parent        → return          见 03
// effectTag     → flags           见 04、06
// requestIdleCallback → scheduler 见 03、07
```

## 初级

### 工作单元是堆上的一个节点

[03](./03-concurrent-and-fibers.md) 把递归拆成循环，每次处理一个 Fiber。

| 指针 | 指向 |
| --- | --- |
| `child` | 第一个子节点 |
| `sibling` | 下一个兄弟 |
| `return` | 父节点 |

### Render 停得下，Commit 不停

[04](./04-commit-and-reconciliation.md) 把改 DOM 从循环里挪走。

```js
// render：在内存里建下一棵树，nextUnitOfWork 可以停
// commit：appendChild / 改属性 / 删除，一次做完
```

### 屏幕上的树和正在算的树成对

`current` 是已经画出来的那棵，`workInProgress` 是这一轮的草稿纸，对应节点用 `alternate` 互指。

```js
wipRoot.alternate = currentRoot
// commit 成功后 currentRoot = wipRoot
```

### 函数组件的账本在 fiber 上

[05](./05-function-components-and-hooks.md) 里，函数自己没有 DOM，`useState` 靠调用顺序对上上一次的挂钩。

```jsx
function Counter() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>{n}</button>
}
```

### 这三句分给三篇

按钮、数字、点击各自落在不同的章节，读的时候按这张表对。

| 现象 | 落点 |
| --- | --- |
| 按钮是 host 节点 | [03](./03-concurrent-and-fibers.md) 的 `stateNode` |
| `n` 住在 Counter 那条 fiber 上 | [05](./05-function-components-and-hooks.md) |
| 点击排一次新的 render，commit 才改文字 | [04](./04-commit-and-reconciliation.md)、[10](./10-state-update.md) |

## 中级

### 调用栈能对上官方函数名

[06](./06-map-to-real-source.md) 把 Didact 的一个函数拆成向下和向上。

```js
// performUnitOfWork
//   beginWork → updateFunctionComponent → renderWithHooks → 你的函数
//   没有 child → completeWork
```

### 列表只比同一排

[09](./09-diff.md) 用三条限制决定 DOM 能不能留下来。

| 限制 | 你写组件时的后果 |
| --- | --- |
| 只比同级 | 跨层挪动会删掉再新建 |
| `type` 不同整棵换掉 | 外层标签一换，里面没提升的输入状态会丢 |
| `key` 声明还是同一个 | 漏了 key，中间插入会让后面的输入错位 |

### 更新是往队列里放一封信

[10](./10-state-update.md) 里，`setState` 的下一行仍是这一次 render 的值。

```js
// dispatch → Update 入队 → ensureRootIsScheduled
// 下一轮 render 才 fold 进 memoizedState
// commit 才改 DOM
```

### 七句对上七处

每一句只在它的主章里讲完，这里用来串顺序。

| 句 | 主章 |
| --- | --- |
| 元素是 `{ type, props }`，上面还有 `key`、`ref` | [02](./02-createElement-and-render.md) |
| Fiber 把调用栈摊成链表 | [03](./03-concurrent-and-fibers.md) |
| Render 打标，Commit 改 DOM | [04](./04-commit-and-reconciliation.md) |
| hooks 挂在 `memoizedState` 链表上 | [05](./05-function-components-and-hooks.md) |
| props 没变可以 bailout | [06](./06-map-to-real-source.md) |
| Lane 和 Scheduler 决定谁先做、做多久 | [07](./07-react-18-source.md) |
| Diff 靠 `key` 和 `type` | [09](./09-diff.md) |

## 高级

### 并发入口和两套号码

[07](./07-react-18-source.md) 把「何时让出」和「这一趟算哪些更新」拆开。

| 套 | 管什么 |
| --- | --- |
| `createRoot` 的并发根 | 工作循环可以在时间片到了时停 |
| Scheduler | 大约 5ms 一片，用 `MessageChannel` 续跑 |
| Lane | 点击和 `startTransition` 可以同时挂在树上 |
| commit 子阶段 | mutation 改 DOM，layout 在绘制前，passive 在绘制后 |

### 19 加在同一条路上

[08](./08-react-19-source.md) 的新能力和 Fiber 主路径的关系就这几行。

```js
// use：没准备好的 Thenable 走 Suspense 那条抛出
// Flight：服务端送来的是序列化元素树
// Actions：异步提交收成 transition
// Activity：藏起子树时留下 state 和 DOM，卸掉 effect
```

### 本仓库走浏览器这条入口

`apps/console/*` 用 Vite，入口是 `react-dom/client` 的 `createRoot`。

```js
// 页面走 CSR
// 搜 'use server' 不该有结果
// Flight 在官方的 react-server / react-client
```

### 书里没写完的后半落在 7 和 8

打断、自动批处理、Suspense 分别能在这两章对上名字。

| 书里标成未完成的 | 本笔记 |
| --- | --- |
| 高优先级打断低优先级 | [07](./07-react-18-source.md) 丢掉 WIP，低优先级的 Update 还在队列 |
| batchedUpdates | [10](./10-state-update.md)，18 起扩到 timeout 和 Promise |
| Suspense | [07](./07-react-18-source.md) 的抛出路径，[08](./08-react-19-source.md) 的 `use` |

## 看完你应该能

- 按上面的表排出阅读顺序，并说出每一篇只要弄懂的那一句。
- 用自己的话讲清：元素带着 `type`、`props`、`key`、`ref`，Fiber 让渲染可以暂停，Commit 才改页面。
- 指出卡颂哪一块对应本笔记的哪一篇，以及书里没写完的并发后半在 7、8 章。
- 说明本仓库是 19.2 的浏览器渲染，源码主线仍是 18 的 Lane 和调度器，RSC 要另看第 8 章。
- 拿着「机制索引」知道某个字段该在哪一章追，避免在每一篇里把同一套队列再讲一遍。
