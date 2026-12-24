# local-utils

本机小工具。一个工具一个目录，网页和手机进同一个工具。

网页在站点的 `apps/console/utils`，路由是 `/utils/<工具 id>`。手机端就是这个目录，入口是 `App.tsx`。

## 工具

| 工具 | 网页路径 | 代码 |
| --- | --- | --- |
| 图纸面积计算 | `/utils/floor-area` | `tools/floor_area` |
| 签名助手 | `/utils/sign` | `tools/sign` |
| CIDR 是否覆盖的对比 | `/utils/cidr` | `tools/cidr` |
| 深圳规划地图 | `/utils/sz-map` | `tools/sz_map` |

同一子应用里还有股票持仓成本 `/utils/stock-cost`、OpenAPI 说明 `/utils/openapi`，代码在 `apps/console/utils`。

说明在 [docs/floor-area.md](docs/floor-area.md)、[docs/sign.md](docs/sign.md)、[docs/cidr.md](docs/cidr.md)、[docs/sz-map.md](docs/sz-map.md)。

## 运行

在仓库根目录：

```bash
pnpm install
pnpm dev
```

勾选 `main` 和 `utils`。浏览器打开 http://localhost:9000/utils/list 。

手机端：

```bash
pnpm --filter @local/app start
```

用 Expo Go 扫码。图纸识别第一次会下载中文语言包，签名预览第一次会下载 PDF 库，这两步需要联网。

安卓包只打 arm64，设置在 `app.json`。体积说明见 [docs/apk.md](docs/apk.md)。
