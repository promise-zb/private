# 8. React 19 与 19.2

**19.0 稳定：2024-12。19.2：2025-10-01。** 本仓库 `apps/*` 依赖 `react@^19.2`。

19 接在 18 的并发上面，把表单提交、乐观更新、服务端组件、资源加载收进核心。很多能力在 Next.js 这类框架里最完整。纯 Vite SPA 只用其中一部分。

## 入门

19 起，`ref` 是函数组件的普通 prop。为了转给内部的 input，多数情况不必再包 `forwardRef`。`forwardRef` 还能用，主要给还要兼容 18 的库。类型要用 `@types/react` 19。

```tsx
function Input({ ref, ...rest }: React.ComponentProps<'input'>) {
  return <input ref={ref} {...rest} />;
}
```

父组件写 `<Input ref={elRef} />`，`elRef.current` 就是那个 input。

可以先不管：`'use server'`、RSC、`Activity`、React Compiler。表单若已经用 Antd 的 `onSubmit`，继续用，不必改成 Action。

## 初级

每天可能见到的 19 写法有三样：把头信息写在组件里、客户端表单 Action、提交按钮读 pending。

```tsx
function Head({ title }: { title: string }) {
  return <title>{title}</title>;
}
```

浏览器标签上的文字变成 `title`。`meta`、`link` 也可以写在组件里，React 会提升到 `document.head`。本仓库的 SEO 更多走 `@packages/seo` 的 `applyDocumentSeo`，解决的是同一件事。

```tsx
function SaveForm() {
  return (
    <form action={async (formData) => {
      await api.save(String(formData.get('name')));
    }}>
      <input name="name" />
      <button type="submit">保存</button>
    </form>
  );
}
```

提交后，React 知道这个异步函数还在跑。输入框的 `name` 会进 `formData`。这是 **≥19.0** 的 Form Actions。

```tsx
import { useFormStatus } from 'react-dom';

function SaveButton() {
  const { pending } = useFormStatus();
  return <button type="submit">{pending ? '保存中' : '保存'}</button>;
}
```

这个按钮必须渲染在那个 `<form>` 里面。提交过程中文字变成「保存中」。

最常见的错：从 Next 的文章里抄上 `'use server'`。那一行表示函数在服务端跑。本仓库是 Vite + qiankun 的浏览器应用，没有这套运行时。纯客户端的 `action={async (formData) => { ... }}` 不要加那一行。

`useOptimistic` 也是 19.0，用来先把结果画出来。日常表单先不必写，例子在本章高级。

## 中级

提交要同时拿到错误和 pending 时，用 `useActionState`（实验期叫过 `useFormState`）。

```tsx
function Editor() {
  const [error, submit, pending] = useActionState(async (_prev, formData) => {
    return save(String(formData.get('name')));
  }, null);
  return (
    <form action={submit}>
      <input name="name" />
      <button type="submit" disabled={pending}>保存</button>
      {error ? <p>{error}</p> : null}
    </form>
  );
}
```

保存失败时，段落里出现 `save` 返回的错误。请求进行中，按钮是禁用的。

什么时候用：你自己写原生 form，又想少管一套 loading。Action 会把异步函数当成更新来处理。

什么时候别用：页面已经是 Antd 表单。继续 `onSubmit` 是对的。不要为了用新 API 把现有表单改掉。也不要在 SPA 里加 `'use server'`。

`use(promise)` 或 `use(context)` 在渲染时读取。Promise 还没完成就会 suspend，上面要有 `Suspense`。它和普通 Hook 不同，可以写在 `if` 里。每次渲染都 `fetch()` 出一个新 Promise，会反复挂起，需要框架的 `cache()` 或你自己按 key 去重。客户端页面更常见的仍是 `useEffect` 或请求库。细节上的依赖规则见 [Hooks 详解](./04-hooks.md)。

## 高级

Tab 切走还要记住输入，又不要后台定时器一直跑，用 **19.2** 的 `Activity`。现在没有这种 Tab，可以先不写。

```tsx
import { Activity } from 'react';

function Tabs({ tab }: { tab: string }) {
  return (
    <Activity mode={tab === 'a' ? 'visible' : 'hidden'}>
      <PanelA />
    </Activity>
  );
}
```

`hidden` 时界面是隐藏的，state 和 DOM 还在，effect 会清理，更新推迟到空闲。`visible` 时再显示，effect 重新挂上。条件卸载会丢掉输入。一直挂着又会让定时器在后台跑。`Activity` 卡在这两者中间。

先把新的一行画出来、请求失败再收回，用 `useOptimistic`：

```tsx
const [optimistic, addOptimistic] = useOptimistic(todos);

function onAdd(text: string) {
  addOptimistic([...optimistic, { text, pending: true }]);
  startTransition(() => save(text));
}
```

点添加后，列表马上多出一条待办。`save` 失败时，画面回到原来的 `todos`。没有这种「先显示成功」的按钮，可以先不写。

另一件是 Server Components。**18 实验，19.0 稳定。** 组件默认在服务端跑完，把结果发到浏览器。服务端组件不能 `useState`、`useEffect`，也不能碰浏览器 API。它可以 `await` 数据库，密钥只留在服务端。要交互的那一块用 `'use client'` 标成客户端组件。

本仓库是浏览器里的 Vite + qiankun，没有 RSC。不要在 `apps/main` 里写 `'use server'`。以后如果用 Next，再学这一层。

从 18 升到 19，这些不删掉会直接挂：`ReactDOM.render`、字符串 ref、旧 Context。`propTypes` 改用 TypeScript。函数组件的 `defaultProps` 改成参数默认值。**19.1（2025-03）** 是稳定补强，没有另一套页面写法。

19.2 其余增量，业务里多半先不用：`useEffectEvent`（第 4 章）、性能面板里的 React tracks、预渲染的 resume API、`useId` 的前缀 `_r_`。`preload`、`prefetchDNS` 给框架预加载字体和样式，单页先不必手写。

React Compiler 1.0 也在 **2025-10**，和 19.2 同一时期，但是构建插件，不是换了 React 就自动开启。它帮你少写 `useMemo` / `useCallback`。本仓库还没有把它当成默认必开项。

你现在写页面，按这个顺序就够：函数组件和 16.8 的 Hooks，入口交给已经写好的 `createRoot`，需要转发 ref 时把它当 prop。大表格再加第 7 章的 transition。

`use(promise)` 要和缓存一起用。每次渲染都 `fetch()` 出一个新 Promise，会反复 suspend。客户端页面继续用第 3 章的 effect，或 `@packages/openapi`。框架里的 `cache()` 再留给以后的 RSC。

## 看完你应该能

- 在函数组件参数里接收 `ref`，并转到内部 input
- 写一个不带 `'use server'` 的客户端 `<form action={...}>`
- 用 `useFormStatus` 或 `useActionState` 显示提交中和错误
- 说出 Antd 表单继续用 `onSubmit` 是对的
- 知道 `Activity` 和 RSC 是后面的题目，本仓库现在没有 RSC
