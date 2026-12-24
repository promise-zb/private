#!/bin/bash

echo "[postbuild] 生成 404 fallback: dist/404.html ← dist/main/index.html"
cp dist/main/index.html dist/404.html

echo "[postbuild] 生成根入口: dist/index.html ← dist/main/index.html"
cp dist/main/index.html dist/index.html

# 子应用的 index.html 改名为 entry.html。
# 否则刷新 /admin/ 会直接打开子应用页面，主应用壳和样式都不会加载。
# qiankun 生产 entry 是 /<app>/entry.html，整页刷新仍回退到根 index.html。
for dir in dist/*/; do
  name="$(basename "$dir")"
  if [ "$name" = "main" ] || [ ! -f "${dir}index.html" ]; then
    continue
  fi
  mv "${dir}index.html" "${dir}entry.html"
  echo "[postbuild] ${name}/index.html → entry.html"
done

# Workers 静态资源用 configs/wrangler.jsonc 的 not_found_handling。
# dist/_redirects 的 /* → /main/index.html 会被判成无限循环，部署直接失败。
rm -f dist/_redirects

echo "[postbuild] 完成"
