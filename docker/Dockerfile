# syntax=docker/dockerfile:1
# Image for the Raspberry Pi 5 (ADR-0008, ADR-0020): built on the Pi itself, so it is linux/arm64
# without cross-building. Backend and web build run in one container; the backend serves both.

ARG NODE_VERSION=26
ARG PNPM_VERSION=12.29.0

FROM node:${NODE_VERSION}-bookworm-slim AS base
ARG PNPM_VERSION
ENV CI=true
# pnpm sets up its native binary in an install script; allow it explicitly.
RUN npm install --global --allow-scripts=pnpm pnpm@${PNPM_VERSION}
# Compilers in case better-sqlite3 has no prebuilt binary for this Node version and platform.
RUN apt-get update \
  && apt-get install --yes --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# Manifests only, so that dependencies are cached until one of them changes. The Android app's
# manifest is needed because the lockfile lists it; its packages are not installed.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/backend/package.json apps/backend/
COPY apps/web/package.json apps/web/
COPY apps/android/package.json apps/android/

# Build: web frontend and backend bundle.
FROM base AS build
RUN pnpm install --frozen-lockfile --filter @wtt/backend... --filter @wtt/web...
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/backend apps/backend
COPY apps/web apps/web
RUN pnpm --filter @wtt/web build && pnpm --filter @wtt/backend build

# Runtime dependencies of the backend only (fastify, better-sqlite3, …).
FROM base AS deps
RUN pnpm install --frozen-lockfile --prod --filter @wtt/backend

FROM node:${NODE_VERSION}-bookworm-slim AS runtime
ENV NODE_ENV=production \
  HOST=0.0.0.0 \
  PORT=3000 \
  DATABASE_PATH=/data/wtt.sqlite \
  BACKUP_DIR=/backup \
  WEB_DIR=/app/apps/web/dist
WORKDIR /app/apps/backend
COPY --from=deps /app /app
COPY --from=build /app/apps/backend/dist ./dist
COPY --from=build /app/apps/backend/drizzle ./drizzle
COPY --from=build /app/apps/web/dist /app/apps/web/dist
RUN mkdir -p /data /backup && chown node:node /data /backup
USER node
VOLUME ["/data", "/backup"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "--enable-source-maps", "dist/server.js"]
