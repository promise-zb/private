---
name: coding-conventions
description: >-
  本仓库前端编码规范。写或改界面、组件、接口调用时使用。能用组件库就用组件库；前端接口走 OpenAPI；代码保持精简，不要过度封装。特殊接口须先向用户确认。
---

# 编码规范

1. 能使用组件库尽量使用组件库
2. 前端所有接口调用需要使用openapi，特殊接口报告我确认之后可以另行决断
3. 代码尽量精简，不要过渡封装

## 在本仓库里怎么落地

- 组件库是各子应用已依赖的 **Ant Design（antd）**。按钮、表单、表格、提示、排版优先用 antd，不要再手写一套同样的控件。
- OpenAPI 指 `@packages/openapi` 生成的 `OpenApi*` 工厂（如 `OpenApiApiServer`）。契约在 `api/*.yaml`。改过 yaml 后在 `packages/openapi` 执行 `pnpm run generate`，调用处用生成出的方法，不要手写 `fetch` 或另造类型。
- 某接口确实不能走 OpenAPI 时，停下来说明原因，等用户确认后再决定写法。
- 直接写在调用处能看懂的逻辑不要再包一层。不为了一两处调用新增 wrapper、工具函数或抽象层。
