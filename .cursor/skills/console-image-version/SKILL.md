---
name: console-image-version
description: >-
  维护 console 子应用 package.json 版本，并按 v版本-时间-commit-hybrid 生成镜像 tag。
  改 apps/console 子应用、打 Docker 镜像、写镜像 tag 或用户提到 hybrid、1.0.0、0.0.0 时使用。
---

# Console 镜像版本

镜像 tag 格式：`v1.0.0-202612241004-123asdas-hybrid`

- `v1.0.0`：该子应用 `package.json` 的 `version`
- `202612241004`：时间，年月日时分，时区 `Asia/Shanghai`
- `123asdas`：commit id 截取前 8 位
- `hybrid`：多架构清单，只包含 `linux/amd64` 和 `linux/arm64`。不要加入 darwin、Windows、`linux/arm/v7`、`linux/arm64/v8`

## 改版本

1. 若子应用 `package.json` 的 `version` 是 `0.0.0`，改成 `1.0.0`。
2. 后续该子应用有改动，升级对应版本。普通改动升 patch：`1.0.0` → `1.0.1`。
3. 只改了哪个子应用，就只升哪个。改了被多个子应用引用的包，升级所有受影响子应用。
4. 新建子应用从 `1.0.0` 起。
5. 网关镜像用仓库根 `package.json` 的 `version`。

不要在 CI 里自动改版本并提交。版本由改代码的人写入 `package.json`。

## 生成 tag

```bash
node scripts/deploy/console_image_tag.mjs login
```

GitHub Actions 里，父流水线先跑 `node scripts/deploy/console_image_tag.mjs --time`，再把同一个 `IMAGE_TIME` 传给各子流水线，避免并行打镜像时分钟级时间戳不一致。

打 hybrid 镜像：

```bash
TAG="$(node scripts/deploy/console_image_tag.mjs login)"
docker buildx build -f configs/docker/Dockerfile --platform linux/amd64,linux/arm64 --build-arg APP=login --build-arg IMAGE_TAG="$TAG" -t "private-console-login:${TAG}" .
```
