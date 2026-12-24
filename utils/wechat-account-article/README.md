# wechat-account-article

本机写公众号草稿，站点上预览成稿。

阅读页是 `apps/console/poetry`，菜单「诗词赏析」，路径 `/poetry`。文稿和封面在这个目录的 `collections/`。命令行在 `cli/`，工作台在 `apps/web/wechat`，都只在本机跑。工作台访问 `127.0.0.1:8787`，由命令行去调公众号。这个端口和 bot-server 默认端口相同，两个一起跑时改 `cli/.env` 里的 `WECHAT_PORT`。

AppSecret 放在 `cli/.env`（从 `cli/.env.example` 复制）。`data/` 是草稿箱，不入库。

## 运行

在仓库根目录：

```bash
pnpm dev:wechat
pnpm wechat -- draft list
```

工作台是 http://127.0.0.1:5173 。阅读页跟站点一起开，浏览器打开 http://localhost:9000/poetry 。
