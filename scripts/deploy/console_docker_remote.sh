#!/usr/bin/env bash
# 在部署机上只更新一个 console 服务。由 GitHub Actions 经 SSH 调用。
# 环境变量：APP、IMAGE、TAG、COMPOSE_DIR
set -euo pipefail

APP="${APP:?APP 未设置}"
IMAGE="${IMAGE:?IMAGE 未设置}"
TAG="${TAG:?TAG 未设置}"
COMPOSE_DIR="${COMPOSE_DIR:-/opt/private-console}"
SERVICE="$APP"
if [ "$APP" = "gateway" ]; then
  SERVICE=gateway
fi

mkdir -p "$COMPOSE_DIR"
cd "$COMPOSE_DIR"

ENV_FILE="$COMPOSE_DIR/.env"
LOCK_FILE="$COMPOSE_DIR/.env.lock"
touch "$ENV_FILE" "$LOCK_FILE"

upsert_env() {
  local key="$1"
  local value="$2"
  local tmp
  tmp="$(mktemp "${ENV_FILE}.XXXXXX")"
  if grep -q "^${key}=" "$ENV_FILE"; then
    sed "s|^${key}=.*|${key}=${value}|" "$ENV_FILE" > "$tmp"
  else
    cat "$ENV_FILE" > "$tmp"
    printf '%s=%s\n' "$key" "$value" >> "$tmp"
  fi
  mv "$tmp" "$ENV_FILE"
}

(
  flock 9
  upsert_env CONSOLE_REGISTRY "${CONSOLE_REGISTRY:-private}"
  KEY="IMAGE_TAG_$(echo "$APP" | tr '[:lower:]' '[:upper:]')"
  upsert_env "$KEY" "$TAG"
  docker pull "${IMAGE}:${TAG}"
  docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" up -d --no-deps "$SERVICE"
  if [ "$APP" != "gateway" ]; then
    docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" up -d --no-deps gateway
  fi
) 9>"$LOCK_FILE"
