# 2. `createElement` 与递归 `render`

对应原文 **Step Zero–II**。[Build your own React](https://pomb.us/build-your-own-react/) 把这份迷你实现叫 **Didact**。这章先丢掉框架，用原生 DOM 把同一棵树画出来，再自己写 `createElement` 和第一次 `render`。

心智对应 **React ≤15**：一次递归走完整棵树，中途不能停。真实 15 还有 class、合成事件、批量更新，教学实现先不做。术语：element 指元素对象，node 指真实 DOM。

## 入门

写 JSX 像在便签上点菜，还没进厨房。便签上只有两栏：菜名，和这道菜的做法、配菜。`createElement` 负责把便签抄成普通对象。`render` 才是进厨房：按对象创建 DOM，抄属性，再处理每一道配菜，最后端上桌。

问题就出在「端上桌」和「做下一道」绑在同一次递归里。树有多深，调用栈就有多深。整桌没做完，浏览器插不进「有人在说话」（点击、输入、动画）。

最小流程：

```jsx
const element = <h1 title="foo">Hello</h1>
```

编译器把它收成函数调用。17 之前默认是经典运行时，之后仍可选：

```js
const element = React.createElement('h1', { title: 'foo' }, 'Hello')
```

返回值就是一张纸条：

```js
{
  type: 'h1',
  props: { title: 'foo', children: 'Hello' },
}
```

`type` 是字符串时，就是 host 组件，对应 `document.createElement` 的标签名。函数类型留到 [05](./05-function-components-and-hooks.md)。`props.children` 是字符串，更常见是子元素数组，所以元素本身就是树。

## 初级

**第 1 步，不用 React，手动画同一棵树。** 先确认纸条和 DOM 是两样东西。下面只处理一个 `h1` 和一个文本：

```js
const node = document.createElement(element.type)
node.title = element.props.title
const text = document.createTextNode('')
text.nodeValue = element.props.children
node.appendChild(text)
container.appendChild(node)
```

文本走 `createTextNode`，是为了后面把文本也当成一种元素，和标签共用同一套逻辑。`innerText` 会把这条路堵死。

**第 2 步，自己写 `createElement`。** `children` 用 rest，保证永远是数组。字符串、数字包成 `TEXT_ELEMENT`：

```js
function createElement(type, props, ...children) {
  return {
    type,
    props: {
      ...props,
      children: children.map((child) =>
        typeof child === 'object' ? child : createTextElement(child),
      ),
    },
  }
}
```

```js
function createTextElement(text) {
  return {
    type: 'TEXT_ELEMENT',
    props: { nodeValue: text, children: [] },
  }
}
```

官方不会把原始值预先包成元素，也没有 children 时不会造空数组。Didact 为了少写分支故意简化。告诉编译器用我们的函数，可以写 `/** @jsx Didact.createElement */`。今天的项目一般是 `"jsx": "react-jsx"`，产物里看不到这条 pragma。

**第 3 步，第一次 `render`：递归创建 DOM。** 这里只处理第一次挂载。更新和删除在 [04](./04-commit-and-reconciliation.md)。

```js
function render(element, container) {
  const dom =
    element.type === 'TEXT_ELEMENT'
      ? document.createTextNode('')
      : document.createElement(element.type)
  Object.keys(element.props)
    .filter((key) => key !== 'children')
    .forEach((name) => {
      dom[name] = element.props[name]
    })
  element.props.children.forEach((child) => render(child, dom))
  container.appendChild(dom)
}
```

顺序固定：按 `type` 建节点，抄 props，对每个 child 递归，再 `appendChild`。到这里 JSX 已经能出现在页面上。

**第 4 步，看清这一步为什么走不远。** `render` 是同步递归。树一大，主线程被占满，点击和输入都要等整棵树返回。这就是 15 的 Stack Reconciler 卡顿的来源。下一章把工作拆成单元，见 [03](./03-concurrent-and-fibers.md)。

**最容易记混：** 元素对象和 DOM 节点。`createElement` 不碰页面。页面上的节点要等 `render` 里的 `document.createElement` 和 `appendChild`。

## 中级

你在组件里 `return` 的那棵 JSX，运行时就是这种元素树。这一章的 `render` 还不会调用函数组件，它只认识 host。你第一次打开页面、整棵界面一起出现，对上的就是这次同步递归：每个节点建完就挂到父 DOM 上，浏览器要等递归结束才有机会绘制。

```jsx
const element = (
  <div id="foo">
    <a>bar</a>
    <b />
  </div>
)
// render(element, container) 的顺序：
// div 建节点 → 递归 a → 递归 b → 自底向上 appendChild
```

把上面这棵树展开走一遍，就能对上「第一次打开页面」。先处理 `div`：`type` 是字符串，`document.createElement('div')`，把 `id` 抄到节点上。然后递归第一个孩子 `a`。`a` 的孩子是文本，先包成 `TEXT_ELEMENT`，`createTextNode`，再挂到 `a` 上。`a` 挂到 `div` 上。接着同样处理空的 `b`。最后 `div` 挂到容器上。整段递归返回之前，浏览器插不进绘制，所以你看到的是整棵一起出现。

`setState`、调度、Fiber、diff 都还没进场。没有单独的 commit，因为 `appendChild` 就写在递归里面。真实 React 15 的递归发生在 `reconcileChildren` 一类函数里，同样是边调和边碰宿主。16 起这段递归被循环替换。你后来看到的「点一下，数字下一帧才变」，要等更新从「立刻 appendChild」里拆出去。

你在组件里写的是函数，这一章的 `render` 还不会调用它。它收到的是已经调用过 `createElement` 的元素。函数要等 `type` 是函数时才执行，那是 [05](./05-function-components-and-hooks.md)。卡颂讲 JSX 时是同一件事：JSX 是 `createElement` / `jsx()` 的语法糖。运行时看到的是 `{ type, props, key, ref }`。

今天项目里的编译选项一般是 `"jsx": "react-jsx"`。产物不会再依赖文件顶上的 `/** @jsx Didact.createElement */`。教学代码仍用这条 pragma，是为了让 `<div>` 调用我们自己的 `createElement`，而不是 `React.createElement`。

## 高级

再往下读源码，才会碰到两件教学实现故意省掉的事。现在记不住也能写页面。你继续写 JSX 就行，编译器会帮你调用。

第一，17 起的新 JSX 运行时。产物里的函数名是 `jsx` / `jsxs`。子节点在编译期就能数清时用 `jsxs`，运行时少一次「这是不是数组」的判断。文件在 `packages/react/src/jsx/ReactJSXElement.js`。经典路径仍叫 `createElement`。两种入口交出来的都是元素对象，后面的 `render` 不关心你从哪个函数进来。

```js
// 经典：React.createElement('h1', { title: 'foo' }, 'Hello')
// 新运行时：jsx('h1', { title: 'foo', children: 'Hello' })
// 多个静态子节点：jsxs('div', { children: [...] })
```

第二，元素上还有 `$$typeof`（`REACT_ELEMENT_TYPE`）。它用来防 XSS。JSON 不能携带 Symbol，服务端若把一段普通对象塞进页面，缺少这个字段就不会被当成元素。Didact 的纸条只有 `type` 和 `props`，够看清递归。读官方 `createElement` 时再看这个字段，以及一并写上的 `key`、`ref`。

官方也不会把字符串预先包成 `TEXT_ELEMENT`，没有 children 时也不会造空数组。那是教学实现为了少写分支。你在页面里写字，不需要模仿这个包装。现在记不住 `jsxs` 和 `$$typeof` 也能写页面。编译器会调用正确的函数，你继续写 JSX 即可。

## 看完你应该能

- 把一段 JSX 说成 `createElement` 调用，并写出 `{ type, props }` 里有什么。
- 用手写 DOM 的四步复述第一次渲染：建节点、抄属性、递归子节点、`appendChild`。
- 说明元素是普通对象，DOM 是 `render` 造出来的另一样东西。
- 说出同步递归为什么会占住主线程，以及这和 15 的卡顿是同一件事。
