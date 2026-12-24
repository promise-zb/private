# local-utils

一个工具一个目录。网页挂在站点 `apps/console/utils`，手机用 Expo。

## 目录

```
App.tsx              Expo 入口
app.json             Expo 配置
tools/<id>/          工具。src 放两端共用的逻辑，web/ 和 app/ 放各自页面，手机组件放 app/components/
docs/                文档
```

网页入口在仓库的 `apps/console/utils`，不在这个目录里。

## 命令

在仓库根目录：

```bash
pnpm install
pnpm dev
pnpm --filter @local/app start
pnpm --filter "./apps/mobile/local-utils/tools/*" test
```

网页勾选 `main` 和 `utils`，打开 http://localhost:9000/utils/list 。

手机端用 Expo Go 扫码。识别图纸、签名预览第一次需要联网，分别下载中文语言包和 PDF 库。

安卓安装包的体积说明在 [apk.md](apk.md)。四个 CPU 平台和对应手机型号在 [android-abi.md](android-abi.md)。

## 新增工具

1. 网页：在 `apps/console/utils/src/pages/list/index.tsx` 加一张卡片，并在 `apps/console/utils/src/router/index.tsx` 接上路由。
2. 手机：在 `src/tools.ts` 加一项，并在 `App.tsx` 的页面表里接上。
3. 建 `tools/<id>/`，纯逻辑放 `src/`，页面放 `web/index.tsx` 和 `app/index.tsx`。只做一端时，另一端的页面可以不建。
4. 列表页图标写在对应那一端，不要抽成两端共用的登记。

CIDR 对比的说明在 [cidr.md](cidr.md)。深圳规划地图的说明在 [sz-map.md](sz-map.md)。
