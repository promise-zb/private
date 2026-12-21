# 9. 生态与本仓库对照

React 本身不管路由、请求和打包。下面是写页面时要认识的周围工具，以及这个 monorepo 已经选好的答案。

本仓库是 **React 19.2**、**react-router-dom 7**、**antd 6**、根上的 **Vite 8**。JSX 配置是 `packages/ts-config` 里的 **`react-jsx`（≥17）**，组件文件可以不写 `import React from 'react'`。

## 入门

### 你写的是组件，Vite 负责送进浏览器

开发时按文件提供 ESM。生产时再打包。应用用 `@vitejs/plugin-react`。子应用再加 `vite-plugin-qiankun`。打包代码不要写进组件函数里。

```tsx
export function ToolsPage() {
  return <h1>工具</h1>;
}
```

### 一条路由对应一块界面

本仓库用 `createBrowserRouter` 和 `RouterProvider`。打开哪个 path，就渲染那一项的 `element`。

```tsx
import { createBrowserRouter, RouterProvider } from 'react-router-dom';

const router = createBrowserRouter([
  { path: '/tools', element: <ToolsPage /> },
]);

export function App() {
  return <RouterProvider router={router} />;
}
```

### 地址里的参数用 useParams

路径写成 `/tools/:id`。组件里读 `id`。不要背 v5 的 `<Switch>` 和 `<Route exact>`。

```tsx
import { useParams } from 'react-router-dom';

function ToolDetail() {
  const { id } = useParams();
  return <p>当前编号 {id}</p>;
}
```

### 跳转用 useNavigate 或 Link

点击后改地址，用 v6/v7 的 `useNavigate`。声明式的跳转用 `<Link to>`。不要再找 `withRouter` 或 `history.push`。

```tsx
import { Link, useNavigate } from 'react-router-dom';

function Go() {
  const nav = useNavigate();
  return (
    <>
      <Link to="/tools">工具</Link>
      <button type="button" onClick={() => nav('/tools')}>
        去工具
      </button>
    </>
  );
}
```

### 按钮和表单优先用 antd

本仓库各应用依赖 **antd 6**，peer 是 React 19。它仍是 props 和 state，不是另一套框架。能用组件库的控件，不要再手写一套。

```tsx
import { Button } from 'antd';

function Save() {
  return <Button type="primary">保存</Button>;
}
```

### 输入框的字先放在组件自己的 state

请求结果也先放在这一页的 state。本仓库业务页没有装 Redux、Zustand 或 TanStack Query。

```tsx
function ToolsPage() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

## 初级

### 嵌套路由画在 Outlet 里

父路由的 `element` 留一个 `<Outlet />`。子路由匹配到谁，谁就出现在那个位置。本仓库 `apps/console/blog` 的 `/blog` 就是这样套 `list` 和详情。

```tsx
import { Outlet } from 'react-router-dom';

function BlogLayout() {
  return (
    <section>
      <Outlet />
    </section>
  );
}
```

### 路由表用对象写在 router 文件里

`path`、`element`、`children` 放在一起。页面组件用 `lazy` 拆包时，外面要有 `Suspense`。本仓库博客列表就是 `lazy(() => import(...))`。

```tsx
const List = lazy(() => import('@/pages/list'));

const router = createBrowserRouter([
  {
    path: '/blog',
    element: <Outlet />,
    children: [{ path: 'list', element: <List /> }],
  },
]);
```

### 换一整屏才用路由

弹层、Tab、向导的下一步，用 state。不要为了打开一个对话框去改 URL，除非你确实要让别人能打开那个地址。

```tsx
function Page() {
  const [open, setOpen] = useState(false);
  return (
    <button type="button" onClick={() => setOpen(true)}>
      {open ? '已打开' : '编辑'}
    </button>
  );
}
```

### 接口走生成出来的 SDK

`@packages/openapi` 提供 `OpenApiApiServer` 这类工厂。契约在 `api/*.yaml`。调用生成的方法，不要在页面里另写一套 `fetch` 和平行类型。

```tsx
import { OpenApiApiServer } from '@packages/openapi';

const api = OpenApiApiServer({ BASE: 'https://api-server.example' });

export function loadList() {
  return api.getStockList({ query: { page: 1 } });
}
```

### 离开页面或关键字变了，取消上一次请求

在 `useEffect` 里请求时带上 `AbortController`，清理函数里 `abort`。过期响应不要 `setState` 盖住新结果。细节在第 3 章。

```tsx
useEffect(() => {
  const ctrl = new AbortController();
  loadList(ctrl.signal);
  return () => ctrl.abort();
}, [q]);
```

### 样式是 antd 加上同目录的 scss

各应用有 `app.scss` 和页面旁的 `index.scss`。没有安装 styled-components、Emotion 或 Tailwind，也没有把样式写成 `*.module.css`。少量间距可以用 `style`。

```tsx
import { Button } from 'antd';
import './index.scss';

function Save() {
  return <Button type="primary">保存</Button>;
}
```

### 弹层用 Antd Modal

它内部是 Portal，父级 `overflow` 裁不到。不要自己 `appendChild` 做对话框。图表那种非 React 库，才在 effect 里自己创建实例，见第 6 章。

```tsx
import { Modal } from 'antd';

function Edit({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onCancel={onClose} title="编辑">
      <p>正文</p>
    </Modal>
  );
}
```

### 语言放在 I18nProvider

`I18nProvider` 和 `useT` 来自 `@packages/i18n`。各子应用在 `App` 里包一层，并带上自己的 `namespaces`。文案不要散落成只写死在某一个按钮里的另一套字典。

```tsx
import { I18nProvider } from '@packages/i18n';

function App() {
  return (
    <I18nProvider namespaces={['blog']}>
      <Page />
    </I18nProvider>
  );
}
```

## 中级

### React Router 7 可以带 loader，本仓库没有用

库本身能在进页面之前读数据。这里的页面在组件里请求。不要为了文章里的 `loader` 去改现有路由表。

```tsx
const router = createBrowserRouter([
  { path: '/tools', element: <ToolsPage /> },
]);
```

### 全局 store 留给真有几十个无关页面一起改的数据

输入、弹窗、这一页的列表，留在局部 state。登录态和语言已经有 Context。列表卡了先分页。本仓库没有 Redux Toolkit，也没有 Zustand、Jotai。

```tsx
function ToolsPage() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

### 类型直接写在参数上

用 `Props` 对象或内联类型。常用的是 `ReactNode`、`ComponentProps<'button'>`。不必强求 `React.FC`。`@types/react` 跟 19 走，`ref` 可以当 prop。

```tsx
function Save({ children }: { children: React.ReactNode }) {
  return <button type="button">{children}</button>;
}
```

### 测试的常见入口是按屏幕上的字来点

业界用 React Testing Library：按按钮文字找到节点，再点击，再看字变了没有。本仓库没有安装这个库，也没有 Jest 或 Vitest。提交前的检查是 **Oxlint**。

```tsx
function Save() {
  const [n, setN] = useState(0);
  return (
    <button type="button" onClick={() => setN((v) => v + 1)}>
      已点 {n}
    </button>
  );
}
```

### 和本仓库的关系：qiankun 子应用里写 React，控件用 antd

主应用用 `registerMicroApps` 和 `start` 按 URL 挂载子应用。`activeRule` 与路径前缀对齐，例如 `/blog`、`/utils`。子应用内部再用自己的 `createBrowserRouter`，path 带上同一前缀。挂载点在主应用布局里的容器。子应用 `main.tsx` 用 `createRoot` 渲染，里面是 antd 和这一章的函数组件。qiankun 卸载时调用 `root.unmount()`。样式以 antd 和各应用的 scss 为主，沙箱没有打开实验性样式隔离。

```tsx
import { Button } from 'antd';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';

const router = createBrowserRouter([
  { path: '/blog/list', element: <Button type="primary">教程</Button> },
]);

export function App() {
  return <RouterProvider router={router} />;
}
```

### 子应用单独打开和被主应用挂上，走同一份 render

`vite-plugin-qiankun` 能看出来是不是在 qiankun 里。不在里面时，自己 `createRoot` 到 `#root`。在里面时，挂到主应用传进来的容器。业务组件不用判断这件事。

```tsx
import { createRoot } from 'react-dom/client';

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
```

### 生产前缀和开发端口在注册表里

`packages/micro-app-cli/micro-apps.registry.json` 写着名字和端口。主应用 `apps/console/main/src/utils/micro_apps_dev.ts` 写着 `activeRule` 和 `prodBase`，例如博客是 `/blog` 和 `/blog/`。路由 path 和这里不一致时，页面会空白。

```tsx
const router = createBrowserRouter([
  { path: '/blog/list', element: <ToolsPage /> },
]);
```

### Next.js 把路由、SSR 和 RSC 绑在一起

那是另一个框架，并绑死 React 版本。本仓库不是 Next。第 8 章的服务端组件不要抄进 `apps/console/*`。旧文章里的 `react-scripts` 已经冻结，这里不用 CRA。

```tsx
export function ToolsPage() {
  return <h1>工具</h1>;
}
```

## 高级

日常页面可以晚一点用。加一页时用上面的路由、局部 state、openapi 和 antd。下面是周围名字，以及本仓库明确没选的方案。

### 数据请求库管的是缓存，不是输入框

TanStack Query 这类库缓存服务端结果、做重试。本仓库没有安装。输入框的字仍然是 `useState`。接口方法仍来自 `@packages/openapi`。

```tsx
function Search() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

### CSS-in-JS 和原子化 CSS 是别的项目的选择

那些方案用运行时插样式，或用类名工具生成 CSS。本仓库页面是 scss 文件加 antd 的 `className` / token。不要再加一套。

```tsx
import { Button } from 'antd';

function Save() {
  return <Button className="save">保存</Button>;
}
```

### enzyme 停在 class 和 16 那一代

新的测试按用户看得见的结果写。即便以后补测试运行器，也不要新开 enzyme。现在仓库里没有测试脚本。

```tsx
function Hello({ name }: { name: string }) {
  return <p>你好，{name}</p>;
}
```

### apps/console/agent 另有 Markdown 组件

`@ant-design/x-markdown` 只在 `apps/console/agent` 的依赖里，用来渲染对话。其他子应用没有这个包，不要在博客或工具页直接 import。

```tsx
import { Button } from 'antd';

function Save() {
  return <Button type="primary">保存</Button>;
}
```

### 表单能用 antd 的 Form 就用它

校验、布局、提交回调整套都有。字段值由 Form 管时，按 antd 的受控方式写。第 8 章的原生 `action` 留给你自己写的 `<form>`。

```tsx
import { Button, Form, Input } from 'antd';

function Save() {
  return (
    <Form onFinish={(values) => console.log(values.name)}>
      <Form.Item name="name">
        <Input />
      </Form.Item>
      <Button htmlType="submit">保存</Button>
    </Form>
  );
}
```

### 标题走 seo 包或 React 19 的 title

`@packages/seo` 的 `applyDocumentSeo` 直接改文档头。组件里的 `<title>` 是第 8 章的写法。同一页不要两套各写一个不同的标题。

```tsx
function Page() {
  return (
    <>
      <title>工具</title>
      <h1>工具</h1>
    </>
  );
}
```

### 官方文档按 19 来读

教程在 [react.dev/learn](https://react.dev/learn)。API 在 [react.dev/reference/react](https://react.dev/reference/react)。升级 18 和 19 的说明在官方博客：[18](https://react.dev/blog/2022/03/08/react-18-upgrade-guide)、[19](https://react.dev/blog/2024/04/25/react-19-upgrade-guide)。回到本目录的顺序看 [README](./README.md)。

```tsx
import { useState } from 'react';

function Counter() {
  const [n, setN] = useState(0);
  return <button type="button" onClick={() => setN((v) => v + 1)}>{n}</button>;
}
```

### 加一页时按这个放

在子应用写函数组件，用 `useState` 管输入。需要接口时调 `@packages/openapi`。在该应用的 `router` 里加一条 `createBrowserRouter` 的 path。弹层用 Antd Modal。文案进 `@packages/i18n`。

```tsx
function ToolsPage() {
  const [q, setQ] = useState('');
  return <input value={q} onChange={(e) => setQ(e.target.value)} />;
}
```

## 看完你应该能

- 用 `createBrowserRouter`、`useParams`、`useNavigate` 加一条带参数的路径
- 把输入留在 `useState`，把接口交给 `OpenApiApiServer`
- 说出样式是 antd 加 scss，测试运行器还没装，检查用 Oxlint
- 用一小节说清：qiankun 按 `activeRule` 挂载子应用，子应用内部是 React Router 和 antd
- 列出这里没有的东西：Redux、TanStack Query、Next、RSC、enzyme、CSS-in-JS
