---
name: local-utils
description: >-
  Conventions for local-utils inside this monorepo: tool directories, the
  apps/utils web routes, the Expo app, packages, floor-area, and PDF sign.
  Use when adding or changing a tool, editing products/local-utils or
  apps/utils tool pages, or when the user mentions 工具, 图纸面积, 签名, CIDR,
  深圳规划地图.
---

# local-utils

动手前先看 [docs/index.md](../../../products/local-utils/docs/index.md)。改面积计算时再看 [docs/floor-area.md](../../../products/local-utils/docs/floor-area.md)。改签名时再看 [docs/sign.md](../../../products/local-utils/docs/sign.md)。改 CIDR 对比时再看 [docs/cidr.md](../../../products/local-utils/docs/cidr.md)。改深圳规划地图时再看 [docs/sz-map.md](../../../products/local-utils/docs/sz-map.md)。

## 每次都要遵守

- 工具代码在 `products/local-utils`。网页入口在 `apps/utils`，和股票成本、OpenAPI 说明放在同一个子应用里。
- 一个工具一个目录：`products/local-utils/tools/<id>/src` 放两端共用逻辑，`web/` 和 `app/` 放页面。
- 某一端不提供的工具，不要写进那一端的列表。
- 网页工具列表写在 `apps/utils/src/pages/list/index.tsx`，路由在 `apps/utils/src/router/index.tsx`。手机工具列表写在 `products/local-utils/src/tools.ts`，路由在 `products/local-utils/App.tsx`。两端各自登记。
- 网页组件写在该工具自己的 `web/` 里。手机组件写在该工具自己的 `app/components/` 里，只放源码，不建 package.json。
- 这个产品的后端以后用 Go，放在 `products/local-utils/backend/`。现在不要提前建目录。
- 需要 wasm 时直接放 `products/local-utils/wasm/`。现在不要提前建目录。
- 工具文档只放 `products/local-utils/docs/`。
- 安卓安装包只打 arm64，体积相关设置留在 `products/local-utils/app.json`。说明见 [docs/apk.md](../../../products/local-utils/docs/apk.md)。
- 代码保持直接。不要过度封装，不要为了一处调用抽 hook、context、工厂。
- 不要使用 TypeScript `enum`。状态、文案用单个字段的常量映射，例如 `areaStatus`、`areaMessage`、`roomName`。
- 组件默认导出函数。props 用一个 interface，默认值写在解构里。调用处保持短，由父组件决定是否渲染。
- 网页端控件遵循 [web-antd](../web-antd/SKILL.md)。画布、地图、签名板这些 antd 没有的交互保持现有写法。手机端不用 antd。
- 目录和文件名遵循 [frontend-dirs](../frontend-dirs/SKILL.md)。

## 改完

在仓库根目录跑 `pnpm --filter "./products/local-utils/tools/*" test`，再跑 `pnpm --filter utils typecheck`。网页有界面变化时用浏览器点一遍 `/utils/list` 和该工具。
