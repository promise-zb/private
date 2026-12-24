#!/usr/bin/env bash
# 用法（仓库根目录）：
#   pnpm deploy:cf          三个都发
#   pnpm deploy:cf front    只发前端
#   pnpm deploy:cf api      只发接口
#   pnpm deploy:cf bot      只发机器人
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

unset http_proxy https_proxy HTTP_PROXY HTTPS_PROXY all_proxy ALL_PROXY
unset socks_proxy SOCKS_PROXY socks5_proxy SOCKS5_PROXY || true

target="${1:-all}"
case "$target" in
  all | front | api | bot) ;;
  *)
    echo "用法: pnpm deploy:cf [all|front|api|bot]" >&2
    exit 1
    ;;
esac

wrangler() {
  pnpm --dir backend/api-server exec wrangler "$@"
}

if [[ "$target" == "all" || "$target" == "api" ]]; then
  echo "[deploy] api-server"
  pnpm --filter api-server deploy:cf
fi

if [[ "$target" == "all" || "$target" == "bot" ]]; then
  echo "[deploy] bot-server"
  pnpm --filter bot-server deploy:cf
fi

if [[ "$target" == "all" || "$target" == "front" ]]; then
  echo "[deploy] 前端构建"
  pnpm run build
  echo "[deploy] 前端"
  wrangler deploy --config "$ROOT/configs/wrangler.jsonc"
fi

echo "[deploy] 完成"
