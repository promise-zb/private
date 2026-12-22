---
name: dev-start
description: >-
  启动本仓库本地开发服务。Grok Build 需要启动这个项目、打开本地页面、验证界面或联调子应用时使用。
  在仓库根目录执行 pnpm dev，再选择对应应用，不要为每个应用各开一个终端。
---

# 启动本地开发

Grok Build 需要启动这个项目时，在仓库根目录直接执行 `pnpm dev`，然后选择对应的应用启动。不要像给每个应用各开一个终端那样，分别跑 `pnpm --filter <app> dev`。

## 怎么启动

1. 先看对应端口是否已经在听。已经在跑就复用，不要再起一份。
2. 工作目录必须是仓库根目录。
3. 执行 `pnpm dev`。它会列出 `apps/console` 下的应用，一次进程里用 turbo 拉起所选应用。
4. 按当前任务勾选应用：
   - 打开站点页面：选 `main` 和对应子应用。例如 AI 工作台选 `main` 和 `agent`，工具页选 `main` 和 `utils`。
   - 只改某一个子应用、并且 `main` 已经在跑：只选那个子应用。
5. 交互菜单用方向键移动、空格勾选、回车启动。当前环境如果不是 TTY，按提示输入序号，多个用逗号或空格分开。
6. 启动后用浏览器打开 `http://localhost:9000/` 下的对应路径，不要改去记各个子应用自己的端口。

## 不要这样做

- 不要为 `main`、`agent`、`utils` 等各开一个终端。
- 不要在子应用目录里单独执行 `pnpm dev` 来代替根目录的 `pnpm dev`。
- 不要重复启动已经在跑的同一组应用。

## 不走 pnpm dev 的情况

`pnpm dev` 只覆盖 `apps/console/*`。下面这些仍用各自原来的命令，同样是一个任务一条命令，不要拆成多个无关终端：

- 公众号工作台：`pnpm dev:wechat`
- 本地 api-server：`pnpm --filter api-server dev:db`
- 桌面 office-engine：`pnpm start:office`
