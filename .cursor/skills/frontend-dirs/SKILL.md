---
name: frontend-dirs
description: >-
  本仓库前端目录和文件命名。新增、移动或整理 apps、packages、products 里的页面、组件、样式、脚本时使用。目录形如 dir/index.tsx、dir/components/xxx/index.tsx，名字小写并用下划线连接。
---

# 前端目录

1. dir/index.tsx, dir/index.scss/css, dir/xxx.ts, dir/components/xxx/index.tsx, dir/components/xxx/index.scss/css, dir/components/xxx/xx.ts
2. 目录和文件命名方式
2.1 非必要的文件或目录，其余全部小写，如果多个单词就使用下划线链接
2.2 scss 的命名，_ 不应该开头

## 必要文件

这些名字由工具或入口决定，保持原样：`index.*`、`main.tsx`、`App.tsx`、`package.json`、`vite.config.ts`、`tsconfig*.json`、`vitest.config.ts`、`*.generated.ts`、语言目录 `zh-CN`。

`package.json` 的 `name` 和网址路径保持现有连字符。组件函数名保持现有写法，只改文件和目录。
