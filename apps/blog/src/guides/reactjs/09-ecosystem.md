# 9. 生态与本仓库对照

React 本身不管路由、请求和打包。下面是写页面时要认识的周围工具，以及这个 monorepo 已经选好的答案。

## 入门

你写的是组件。Vite 负责开发时把文件送进浏览器，生产时再打包。本仓库根上是 **Vite 8**，加上 `@vitejs/plugin-react`。子应用还有 `vite-plugin-qiankun`。JSX 配置是 **`react-jsx`（≥17）**，所以组件文件可以不写 `import React from 'react'`。

```tsx
export function ToolsPage() {
  return <h1>工具</h1>;
}
```

路由指到它时，页面上就是这个标题。打包和挂载不用写在组件里面。

可以先不管：Redux、Next.js、RSC、enzyme、webpack。旧文章里的 `react-scripts` 已经冻结，本仓库不用 CRA。

## 初级

每天对得上的是三件事：路由用 v6/v7 的写法、数据先放组件自己的 state、按钮用本仓库的 Ant Design。

```tsx
import { Route, Routes } from 'react-router-dom';

function AppRoutes() {
  return (
    <Routes>
      <Route path="/tools" element={<ToolsPage />} />
      <Route path="/tools/:id" element={<ToolDetail />} />
    </Routes>
  );
}
```

打开 `/tools` 看到列表页。打开 `/tools/12` 看到详情页。不要背 v5 的 `<Switch>` 和 `<Route exact>`。

```tsx
import { useParams } from 'react-router-dom';

function ToolDetail() {
  const { id } = useParams();
  return <p>当前编号 {id}</p>;
}
```

地址里的 `12` 会显示成「当前编号 12」。跳转用 `useNavigate`，不要用 v5 的 `withRouter`。

```tsx
import { Button } from 'antd';

function Save() {
  return <Button type="primary">保存</Button>;
}
```

页面上是 Ant Design 的主按钮。本仓库是 **antd 6** 加 `@ant-design/icons`，peer 要求 React 19。它仍遵守 props 和 state，不是另一套框架。

```tsx
function Go() {
  const nav = useNavigate();
  return <button type="button" onClick={() => nav('/tools')}>去工具</button>;
}
```

点一下，地址变成工具列表。这是 v6/v7 的 `useNavigate`。不要再找 `history.push` 或 `withRouter`。

最常见的错：把接口结果放进 Redux 再读出来。本仓库业务页多数是局部 state，请求用 `@packages/openapi` 生成的 SDK。TanStack Query（React Query）管的是服务端缓存，不是用来代替输入框 state 的。

周围方案的年份，查的时候看这张表：

| 方案 | 大约何时 | 本仓库 |
| --- | --- | --- |
| webpack + CRA | 2016–2021 主流 | 不用，`react-scripts` 已冻结 |
| Vite | 2020 起 | 在用。开发走 ESM，生产打包 |
| react-router v6 | 2021-11 | `<Routes>`、嵌套、`useNavigate` |
| react-router v7 | 与 Remix 合并后的数据 API | `react-router-dom@^7`，当库来用 |
| Redux / Redux Toolkit | 2015 起；Toolkit **≥2019** 才是现代写法 | 业务页没上全局 Redux |
| Zustand / Jotai / Valtio | 2020 之后更轻的选择 | 现在不必先装 |
| `useSyncExternalStore` | **≥18** | 给外部 store 的作者用 |

## 中级

子应用里的一屏，通常是：路由已经选中这个组件，组件自己管输入，提交或 effect 里再请求。

```tsx
function ToolsPage() {
  const [q, setQ] = useState('');
  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <input value={q} onChange={(e) => setQ(e.target.value)} />
      <p>将按「{q}」查询</p>
    </form>
  );
}
```

打字时，下面那句跟着变。真正发请求时记得处理取消和过期响应，见第 3 章。

什么时候用路由：换 URL 就要换一整屏，用 `Routes` / `Route` / `useParams`。嵌套页面就嵌套 `Route`。

什么时候别用路由：一个弹层、一个 Tab。用 state。弹层用 Antd Modal（里面是 Portal），不要自己 `appendChild`，除非你在接图表那种非 React 库。

什么时候用 Context：登录态和语言。去读 `apps/login` 的 `I18nProvider` 和 `useT`。

什么时候别上全局 store：列表还没卡。卡了先分页或 `memo`。TypeScript 直接写 `function C(props: Props)`。不必强求 `React.FC`。常用类型是 `ReactNode`、`ComponentProps<'button'>`、`CSSProperties`。`@types/react` 跟 19 走，`ref` 在 DOM 和自定义组件上更统一。

在本仓库里加第一页，可以按这个放：

1. 在 `apps/utils` 或任意子应用写一个函数组件，用 `useState` 管表单。
2. 用 `useEffect` 调一次 `@packages/openapi` 生成的接口，离开页面或关键字变了就 abort。
3. 用 `react-router-dom` 加一条嵌套路由。子路由画在父路由的 `<Outlet />` 里。
4. 读 `apps/login` 的 `I18nProvider` 和 `useT`，看 Context 怎么包一层。
5. 弹层用 Antd Modal。列表卡了再分页，不要先装 Redux。

## 高级

微前端和测试，做到那一步再查。现在只加一个页面的话，可以先不碰。

主应用按 URL 用 qiankun 挂载子应用。子应用内部再用自己的 Router。`basename` 要和 `micro-apps.registry.json` 里的路径前缀一致。

```tsx
import { BrowserRouter } from 'react-router-dom';

function Root() {
  return (
    <BrowserRouter basename="/utils">
      <AppRoutes />
    </BrowserRouter>
  );
}
```

子应用挂在 `/utils` 下时，里面的 `/tools` 实际地址是 `/utils/tools`。前缀不一致时，页面会空白或匹配不到路由。

测试按用户能看见的文字和点击来写，用 **React Testing Library**。不要新开 enzyme，它停在 class 和 16 那一代。Hooks 规则本仓库用 **Oxlint**。

Next.js 把路由、SSR、RSC 绑在一起，并绑死 React 版本。本仓库不是 Next。第 8 章的服务端组件不要抄进 `apps/*`。

Redux Toolkit 仍然是一套完整的全局状态方案。这里的页面用不上它也没关系。以后某个状态真的被几十个无关页面读写，再考虑它或更轻的库。

官方材料：

- 教程：[react.dev/learn](https://react.dev/learn)（按 19 写）
- API：[react.dev/reference/react](https://react.dev/reference/react)
- 升级 18：[react.dev/blog/2022/03/08/react-18-upgrade-guide](https://react.dev/blog/2022/03/08/react-18-upgrade-guide)
- 升级 19：[react.dev/blog/2024/04/25/react-19-upgrade-guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide)
- 回到本目录：[README](./README.md)

## 看完你应该能

- 在子应用里加一个带 `useState` 输入框的函数组件页面
- 用 `Routes`、`Route`、`useParams` 加一条 `/tools/:id`
- 说清本仓库是 Vite 8、React Router 7、antd 6、React 19
- 指出语言在 `apps/login` 的 `I18nProvider`，弹层用 Antd Modal
- 列出现在不必引入的东西：Redux、enzyme、Next、RSC
