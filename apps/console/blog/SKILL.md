# Blog 教程站

`apps/console/blog` 是从 0 到 1 的指导教程，不再收录掘金 / 公众号转载。

- 正文在 `src/guides/<系列>/*.md`，由 `src/guides/catalog.ts` 读入。
- 列表按「语言与框架 / 构建与规范 / 容器与编排」用卡片展示，点卡片进入 `/blog/guide/:series/:chapter`。
- 文内相对 `.md` 链接改写成站内章节；外链新开页。
- 新增一套教程：在 `src/guides` 下放目录，并把它登记进 `catalog.ts` 的分组。
