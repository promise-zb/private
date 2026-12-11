# 9. Diff 算法

对应 [卡颂第五章](https://react.iamkasong.com/diff/prepare.html)。Didact 只按下标比 `type`（[04](./04-commit-and-reconciliation.md)）。官方在 `ReactChildFiber.js` 的 `reconcileChildFibers`。算法从 16 到 19.2 没有换骨架。

## 入门

点名时老师只看同一排，不会拿前排的人和后排的人配对。React 比两棵树也是这样：只比兄弟这一排。完全比对两棵树是 O(n³)，1000 个节点就是十亿级比较。三条限制把复杂度压到 O(n)。

同一时刻，一个宿主节点可能同时和四份描述有关：

| 东西 | 角色 |
| --- | --- |
| **current Fiber** | 已经画在屏幕上的那份 |
| **workInProgress Fiber** | 这次要生成、准备画上去的那份 |
| **DOM 节点** | 宿主实例，`stateNode` |
| **JSX / element** | 这次 `render()` 或函数组件的返回值 |

Diff 拿 current Fiber 和这次的 JSX 比，生成 WIP Fiber，并打上 flags。真正的 `appendChild` 在 commit，不在这一步。

三条限制可以各配一个你写过的情况。

只比同级：把 `<div>` 里面的 `<span>` 挪到 `<div>` 外面，React 不会把原来的 span DOM 拎出来复用。旧的删掉，新的再建。跨层寻找的代价就是那个 O(n³)。

type 不同整棵拆掉：`<div><input /></div>` 换成 `<p><input /></p>`，输入框里打到一半的字会丢。因为 div 和 p 对不上，子树一起卸掉，不会单独把 input 救出来。

key 声明「还是同一个」：同一排 `li` 交换顺序时，key 相同的那一项继续用原来的 DOM。没写 key，就只能按下标比，下标 0 的人换了，就被当成另一个节点。

```js
// 1. 只比同级。跨层移动当成删掉再新建
// 2. type 不同，整棵子树拆掉重建
// 3. key 用来声明「还是同一个」
```

## 初级

**第 1 步，先记三条限制，再看 key。** 节点跨层（`div` 里的 `span` 挪到外面）不尝试复用。`<div>` 换成 `<p>`，子孙全部卸掉重建，不递归去猜能不能挪。没有 key 时，列表换位会被当成「这个位置的 type 变了」。

```jsx
<div>
  <p key="ka">ka</p>
  <h3 key="song">song</h3>
</div>
```

```jsx
<div>
  <h3 key="song">song</h3>
  <p key="ka">ka</p>
</div>
```

没有 key：第一个孩子从 `p` 变成 `h3`，第二个从 `h3` 变成 `p`，两次都拆掉重建。有 key：只交换顺序，DOM 复用。列表里用 index 当 key，一旦中间插入或删除，后面的 key 全错，等于废了第 3 条。

**第 2 步，入口先看「同级有几个」。** `reconcileChildFibers(returnFiber, currentFirstChild, newChild)` 按新子节点的形状分支：

| `newChild` | 走哪条 | 同级数量 |
| --- | --- | --- |
| 元素对象（`$$typeof === REACT_ELEMENT_TYPE`） | `reconcileSingleElement` | 单节点 |
| `string` / `number` | `reconcileSingleTextNode` | 单节点 |
| 数组 | `reconcileChildrenArray` | 多节点 |
| 其它对不上 | `deleteRemainingChildren` | 全删 |

Fragment、Portal、Iterable 还有专门分支。心智相同：先看能不能当一个孩子，否则当列表。

**第 3 步，单节点从左到右找唯一能复用的。** 从 `currentFirstChild` 顺着 `sibling` 看。`key` 相同（没写 key 则两边都是 `null`，也算相同）并且 `type` 相同，就 `useFiber` 复用 DOM，剩下的兄弟全部 `Deletion`。见 [卡颂 · 单节点](https://react.iamkasong.com/diff/one.html)。

| 情况 | 删除范围 |
| --- | --- |
| **key 相同、type 不同** | `deleteRemainingChildren`：当前这个以及后面所有兄弟 |
| **key 不同** | 只 `deleteChild` 当前这个，继续看下一个 sibling |

key 相同但 type 不同时，唯一候选已经废了，后面不可能再匹配这一个新节点，所以后面的兄弟一起删。页面是 `ul > li * 3`，更新成 `ul > p`，属于单节点 Diff。三个 `li` 逐个看能不能给这个 `p` 复用，对不上的打删除。

| 更新前 | 更新后 | 复用？ |
| --- | --- | --- |
| `<div>ka</div>` | `<p>ka</p>` | 否。key 都是 `null`，type 变了 |
| `<div key="xxx">` | `<div key="ooo">` | 否。key 已经不同 |
| `<div key="xxx">` | `<p key="ooo">` | 否 |
| `<div key="xxx">ka</div>` | `<div key="xxx">xiao</div>` | 是。复用 DOM，子文本走 Update |

**第 4 步，多节点分两趟。** 同级是数组时，第一趟从左往右吃掉能原地复用的前缀。`key` 和 `type` 对上就复用，`lastPlacedIndex` 记下已经放到的最右旧位置。一旦对不上，跳出第一趟。第二趟把剩下的旧节点放进 Map（有 key 用 key，没 key 用下标），剩下的新节点逐个查表。

查到且 type 对，就复用，并看旧下标和 `lastPlacedIndex`：旧节点要往右挪才打 `Placement`。往左移的情况靠别人插入自然挤过去，避免每个节点都移动。查不到就新建，标 `Placement`。Map 里最后还剩的旧节点标 `Deletion`。这是「尽量少动 DOM」的启发式，不是最优编辑距离。函数名随版本会变，两趟这个想法不变。

用两个节点走一遍。旧列表是 `a`、`b`，新列表是 `b`、`a`，key 分别是 `"a"` 和 `"b"`。第一趟比较下标 0：旧的 `a` 和新的 `b` 对不上，前缀到此为止。第二趟 Map 里还有 `a` 和 `b`。新的第一个是 `b`，查表命中，type 也相同，复用 `b` 的 DOM。新的第二个是 `a`，同样复用。谁需要 `Placement`，看它的旧位置是不是落到了 `lastPlacedIndex` 右边。Didact 没有这第二趟，只按下标比 type，于是会把两个节点都当成变了，DOM 全部拆掉再建。

官方有 key 时，这次更新主要是移动。没有 key 时，下标 0 的 type 若也不同，就更走拆建。所以 key 稳定，比「写了一个看起来唯一的字符串」更重要：中途插入或删除之后，后面的 key 不能跟着下标一起变。index 当 key 就会这样。

**最容易记混：** key 相同只是「可以继续比 type」。type 不同仍然整棵拆掉。只写了 key、把 `div` 换成 `p`，DOM 不会留下来。

## 中级

你写的列表和条件渲染，最后都变成同级 Diff。`setState` 让函数再跑一遍，返回新的元素。调度器选中这一趟之后，`beginWork` 里调用 `reconcileChildFibers`。flags 打在 WIP 上，页面要等 commit 的 mutation 段才变，见 [07](./07-react-18-source.md)。

```jsx
function List({ items }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>{item.name}</li>
      ))}
    </ul>
  )
}
```

`items` 只是换了顺序时，同级是数组，走多节点。可以按这个顺序在脑子里走一遍：

1. 第一趟从下标 0 比较。key 和 type 都能对上的前缀直接复用，`lastPlacedIndex` 记下已经放过的最右旧位置。
2. 第一个对不上的地方停下来。剩下的旧 `li` 放进 Map，key 就是 `item.id`。
3. 剩下的新项逐个查表。查到且仍是 `li`，复用原来的 DOM。需要往右挪的才标 `Placement`。
4. Map 里最后没人认领的旧项标 `Deletion`，commit 时才从文档里拿掉。

你在输入框里打字、列表没有整表闪一下，靠的就是第 3 步复用了 DOM。漏了 key，或者用了会变的 index，中间插入一项之后，后面的 `li` 会在 Map 里对错人，输入状态跟着错位。若某一项从 `<li>` 换成 `<div>`，type 不同，这一项的子树拆掉重建。

Fiber 上 current 是屏幕那排 `li`，WIP 是这次算出来的那排。`stateNode` 只有在复用成功时才指着原来的 DOM。flags 打在 WIP 上，页面要等 commit 的 mutation 段才变，见 [07](./07-react-18-source.md)。

单节点的例子是：原来 `ul` 下面有三个 `li`，更新后 `ul` 下面只剩一个 `p`。新子节点是单个元素，走 `reconcileSingleElement`，不会进数组那两趟。三个 `li` 顺着 `sibling` 逐个看，key 和 type 都对不上这个 `p`，于是打删除。`p` 作为新节点插入。你看到整行列表换成一段文字，就是这条，而不是多节点的换序。

`setState` 在这里的角色只是让函数再返回一棵新元素。调度器决定这一趟算不算。Fiber 的 current 仍是屏幕上那排 `li`，WIP 是这次要提交的 `p`。flags 打完，mutation 段才 `removeChild` 和 `appendChild`。渲染次数和 Lane 在 [10](./10-state-update.md)，这一篇只回答「哪些 DOM 可以留下来」。

## 高级

产出标记的两处细节，现在记不住也能写页面。你写列表时给稳定的 `key`、让同一位置的 `type` 保持稳定，行为就已经对了。

第一，三种标记各写在哪。`Placement` 表示插入，移动也走它。`Update` 表示同一个节点改 props。`Deletion` 打在 current 那一侧，挂到父 fiber 的 `deletions` 上。commit 才 `appendChild` / `removeChild`。读源码时搜 `placeChild`（决定要不要 `Placement`）、`updateSlot` / `updateFromMap`（第二趟）。

第二，mount 和 update 共用一套实现，差别是 `shouldTrackSideEffects`。`mountChildFibers` 在 current 为空时不打 `Placement`，避免首屏每个节点插入一次。`reconcileChildFibers` 在更新时才记录这些副作用。首屏仍能出现，是因为根上那一次插入把 complete 阶段拼好的离屏 DOM 放进容器。文件都在 `packages/react-reconciler/src/ReactChildFiber.js`。搜 `reconcileSingleElement`、`reconcileChildrenArray`、`placeChild`、`updateSlot`、`updateFromMap` 就能对上上面的两趟。

现在记不住 `lastPlacedIndex` 的左右规则，也能写页面。列表给稳定 `key`，同一位置不要无故更换 `type`。移动和插入的具体标记，等页面上出现「不该卸载的状态被卸了」再回来查。

读源码时文件只有一个：`packages/react-reconciler/src/ReactChildFiber.js`。单节点搜 `reconcileSingleElement`，多节点搜 `reconcileChildrenArray`。mount 和 update 的差别搜 `shouldTrackSideEffects`。

## 看完你应该能

- 用「只比同级、type 不同就拆子树、key 表示还是同一个」解释 Diff 为什么是 O(n)。
- 说出单个元素走单节点，数组走两趟：先吃前缀，再查 Map。
- 判断一个小例子能不能复用：先看 key，再看 type。
- 说明没有稳定 key 时，列表中间插入会让后面的节点对错位。
- 指出 Diff 只打标记，DOM 的插入和删除发生在 commit。
