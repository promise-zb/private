#!/bin/sh
# 打印每个 Rust 源文件的行数。超过 400 行时以状态 1 退出。
set -eu
root=$(CDPATH= cd -- "$(dirname "$0")/../../../.." && pwd)
cd "$root/apps/desktop/office-engine"

status=0
for file in $(find crates -name '*.rs' | sort); do
  lines=$(wc -l < "$file" | tr -d ' ')
  if [ "$lines" -gt 400 ]; then
    printf '超过 400  %4s  %s\n' "$lines" "$file"
    status=1
  elif [ "$lines" -lt 300 ]; then
    printf '少于 300  %4s  %s\n' "$lines" "$file"
  else
    printf '范围内    %4s  %s\n' "$lines" "$file"
  fi
done
exit "$status"
