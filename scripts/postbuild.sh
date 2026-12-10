#!/bin/bash

echo "[postbuild] 生成 404 fallback:dist/404.html → dist/main/index.html(解决静态托管刷新 404)"
cp dist/main/index.html dist/404.html 

echo "[postbuild] 生成根入口:dist/index.html → dist/main/index.html"
cp dist/main/index.html dist/index.html 


# Cloudflare 会把 /main/index.html 归一成 /main，再被 /* 命中，部署直接报无限循环。
# 根目录 wrangler.jsonc 已用 not_found_handling=single-page-application，未知路径回 dist/index.html。
if [[ "${WORKERS_CI:-}" == "1" || "${CF_PAGES:-}" == "1" ]]; then
  echo "[postbuild] Cloudflare 跳过 dist/_redirects"
  rm -f dist/_redirects
else
  echo "[postbuild] 写入重写规则:dist/_redirects(/* → /main/index.html 200)"
  echo '/*  /main/index.html  200' > dist/_redirects
fi

echo "[postbuild]完成 ✅ "