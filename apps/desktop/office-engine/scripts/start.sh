#!/bin/sh
set -eu

root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
cd "$root"

if ! command -v cargo-watch >/dev/null 2>&1; then
  printf '没有 cargo-watch。先执行：cargo install cargo-watch\n' >&2
  exit 1
fi

case "${1:-}" in
  word) package=word-app; watch=crates/word ;;
  excel) package=excel-app; watch=crates/excel ;;
  ppt) package=ppt-app; watch=crates/ppt ;;
  office | "")
    printf '正在启动 Office。窗口打开后，这个终端会停在这里；保存代码才会重新编译。按 Ctrl+C 结束。\n'
    exec cargo watch -w crates/office -w crates/word -w crates/excel -w crates/ppt -x "run -p office-app"
    ;;
  *)
    printf '用法: pnpm start [office|word|excel|ppt]\n' >&2
    exit 1
    ;;
esac

printf '正在启动 %s，监视 %s。\n窗口打开后，这个终端会停在这里；保存代码才会重新编译。按 Ctrl+C 结束。\n' "$package" "$watch"
exec cargo watch -w "$watch" -x "run -p $package"
