#!/bin/bash

echo "[postbuild] 生成 404 fallback: dist/404.html ← dist/main/index.html"
cp dist/main/index.html dist/404.html

echo "[postbuild] 生成根入口: dist/index.html ← dist/main/index.html"
cp dist/main/index.html dist/index.html

# Workers 静态资源用 wrangler.jsonc 的 not_found_handling。
# dist/_redirects 的 /* → /main/index.html 会被判成无限循环，部署直接失败。
rm -f dist/_redirects

echo "[postbuild] 完成"
