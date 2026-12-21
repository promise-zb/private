---
name: web-antd
description: >-
  本仓库网页端使用 Ant Design。写或改 apps/console、apps/web 下的页面、按钮、表单、弹窗、表格、提示时使用。能使用 antd 的组件尽量都使用，减少自己不必要的封装。
---

# 网页端组件

能使用antd的组件尽量都使用，减少自己不必要的封装

## 范围

适用于本仓库所有网页端：`apps/console/*`、`apps/web/wechat`、`apps/web/office`。手机端、React Native、Expo 页面不用 antd。

## 怎么做

- 按钮、输入、选择、表单、卡片、弹窗、标签、提示、滑块、上传、表格、分页、排版，用 antd 已有组件。
- 不要再写一套同样的按钮、弹窗、输入框或提示。
- 直接使用 antd 组件，不要为了一处调用再包一层。
- antd 没有的交互保持现有写法：画布、地图、手写签名板、PDF 预览上的拖动。
