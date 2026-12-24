# 单个 console 应用镜像。产物保留 /main/、/login/ 等前缀，给网关按路径转发。
# 用法：docker build -f configs/docker/Dockerfile --build-arg APP=login -t private-login:dev .
# 整站一个容器仍用 configs/docker/Dockerfile.cvm。按子应用部署见 configs/docker/docker-compose.yml。

# -------- build stage --------
FROM node:24-bookworm-slim AS builder

WORKDIR /repo

RUN corepack enable && corepack prepare pnpm@10.13.1 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY turbo.json ./

COPY apps ./apps
COPY packages ./packages
COPY api ./api
COPY scripts ./scripts
COPY backend ./backend
COPY utils ./utils
COPY configs ./configs

RUN pnpm install --frozen-lockfile

# 须用 Turbo，才会先跑依赖包的 ^generate（如 openapi 生成 gen/）
ARG APP=main
ARG DEPLOY_SCOPE=main
ARG BUILD_BRANCH=
ARG IMAGE_TAG=
ENV APP=$APP
ENV DEPLOY_SCOPE=$DEPLOY_SCOPE
ENV BUILD_BRANCH=$BUILD_BRANCH
ENV IMAGE_TAG=$IMAGE_TAG
RUN pnpm exec turbo run build --filter=${APP}
RUN if [ "$APP" != "main" ]; then mv "dist/${APP}/index.html" "dist/${APP}/entry.html"; fi

# -------- runtime stage --------
FROM nginx:alpine

ARG APP=main
ENV APP=$APP
ENV PORT=80

COPY configs/nginx/nginx.main.conf.template configs/nginx/nginx.micro.conf.template /tmp/
COPY --from=builder /repo/dist/${APP} /tmp/app
RUN mkdir -p /etc/nginx/templates "/usr/share/nginx/html/${APP}" \
  && cp -a /tmp/app/. "/usr/share/nginx/html/${APP}/" \
  && if [ "$APP" = "main" ]; then \
       cp /tmp/app/index.html /usr/share/nginx/html/index.html; \
       cp /tmp/app/index.html /usr/share/nginx/html/404.html; \
       cp /tmp/nginx.main.conf.template /etc/nginx/templates/default.conf.template; \
     else \
       cp /tmp/nginx.micro.conf.template /etc/nginx/templates/default.conf.template; \
     fi \
  && rm -rf /tmp/app /tmp/nginx.main.conf.template /tmp/nginx.micro.conf.template

CMD ["/bin/sh", "-c", "envsubst '$$PORT $$APP' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf && nginx -g 'daemon off;'"]
