# TypeScript 从 0 到 1

给 JS 开发者补类型系统与编译选项。本仓库的 `tsc` 是 **`typescript: ~6.0.3`**（JavaScript 编译器，带编译器接口）。7.x 是 Go 原生移植，稳定版还没有这套接口，`@hey-api/openapi-ts` 用不上，所以先不升。

官方：[typescriptlang.org](https://www.typescriptlang.org/) · [7.0 公告](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [6.0 公告](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/)

## 怎么读

| 顺序 | 文档 | 版本基线 |
| --- | --- | --- |
| 1 | [版本时间线](./01-version-timeline.md) | 1 → **7.0** |
| 2 | [类型系统](./02-type-system.md) | 基础全程；`satisfies` **≥4.9** |
| 3 | [编译选项与工程](./03-compiler-and-project.md) | `strict`；`bundler` **≥5.0**；6/7 新默认 |
| 4 | [和本仓库](./04-this-repo.md) | 6.0.3 + Vite |
| 5 | [6.0 与 7.0](./05-ts-6-and-7.md) | **6 = 默认值过渡；7 = 原生编译器** |

最短路径：`strict`（**6/7 已默认 true**）→ 联合/泛型 → `moduleResolution: bundler` → 不要 `enum`。升 7 前先过一遍 6，清掉弃用选项；需要 `typescript-eslint` 等编译器 API 时 7.0 还要和 6 并存。
