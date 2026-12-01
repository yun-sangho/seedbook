FROM node:24-slim AS base

RUN corepack enable && corepack prepare pnpm@8.15.6 --activate
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# --- Dependencies ---
FROM base AS deps

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/database/package.json ./packages/database/package.json
COPY packages/domain/package.json ./packages/domain/package.json
COPY packages/typescript-config/package.json ./packages/typescript-config/package.json
COPY packages/tailwind-config/package.json ./packages/tailwind-config/package.json
COPY packages/native-plugins/package.json ./packages/native-plugins/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY apps/server/package.json ./apps/server/package.json
COPY apps/site/package.json ./apps/site/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json

RUN pnpm install --frozen-lockfile

# --- Build ---
FROM deps AS build

COPY packages/typescript-config/ ./packages/typescript-config/
COPY packages/tailwind-config/ ./packages/tailwind-config/
COPY packages/database/ ./packages/database/
COPY packages/domain/ ./packages/domain/
COPY apps/web/ ./apps/web/
# API 서버 (Hono). 웹의 `/api` catch-all 이 넘긴다 — Next 빌드가 같이 묶는다.
COPY apps/server/ ./apps/server/
# 소개 사이트 (Vite). 빌드한 정적 파일(apps/site/dist)을 Next 의 catch-all 이 준다 (`app/[[...path]]/route.ts`).
COPY apps/site/ ./apps/site/
# 앱 화면 코드 (apps/mobile/src). 소개 사이트가 `@mobile/*` 로 가져다 쓴다 — 앱 화면 자체는 서빙하지 않는다
# (2026-12 모바일 웹 종료). 네이티브 프로젝트(android·ios)는 .dockerignore 로 뺀다.
COPY apps/mobile/ ./apps/mobile/

# 기기 레코드의 writtenBy (`apps/mobile/src/lib/native/device-db/app-build.ts`). 배포 워크플로가 커밋 sha 를 넘긴다.
ARG APP_BUILD=unknown
ENV SEEDBOOK_APP_BUILD=$APP_BUILD

# @seedbook/database 의 dist/ 는 Drizzle 만 export 하므로 Prisma generate 가
# 더 이상 필요 없다. tsc 컴파일 한 번이면 web 이 import 할 수 있다.
RUN pnpm --filter @seedbook/database build
# 소개·약관 페이지를 미리 그린다 (apps/site/dist).
RUN pnpm --filter @seedbook/site build
# Bypass turbo (which would require ^build + format:check) by invoking
# the package build scripts directly via pnpm filter.
RUN pnpm --filter @seedbook/web build

# --- Production ---
FROM base AS production

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001
ENV HOSTNAME=0.0.0.0
# `/api/health` 의 version (apps/server/src/app.ts `serverVersion`). 배포 워크플로가 커밋 sha 를 넘긴다.
ARG APP_BUILD=unknown
ENV SEEDBOOK_APP_BUILD=$APP_BUILD

# Run as non-root
RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs

# Next.js standalone output contains server.js plus a minimized node_modules
# tree (with the workspace layout preserved thanks to outputFileTracingRoot).
COPY --from=build --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
# Static assets and the public dir must be copied separately per Next.js docs.
COPY --from=build --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public
# 소개 사이트 정적 파일. Next 의 작업 폴더(apps/web) 옆이라 catch-all 이 `../site/dist` 로 읽는다.
COPY --from=build --chown=nextjs:nodejs /app/apps/site/dist ./apps/site/dist

USER nextjs

EXPOSE 3001

CMD ["node", "apps/web/server.js"]

# --- Development ---
FROM deps AS development

WORKDIR /app

# Shared packages (change infrequently — good cache layer)
COPY packages/typescript-config/ ./packages/typescript-config/
COPY packages/tailwind-config/ ./packages/tailwind-config/
COPY packages/database/ ./packages/database/
COPY packages/domain/ ./packages/domain/

RUN pnpm --filter @seedbook/database build

# Web config files only — source directories come in via volume mounts
COPY apps/web/package.json ./apps/web/
COPY apps/web/next.config.js ./apps/web/
COPY apps/web/tsconfig.json ./apps/web/
COPY apps/web/postcss.config.js ./apps/web/
COPY apps/web/components.json ./apps/web/
COPY apps/web/vitest.config.ts ./apps/web/
COPY apps/web/vitest.setup.ts ./apps/web/

ENV NODE_ENV=development
ENV PORT=3001
ENV HOSTNAME=0.0.0.0

EXPOSE 3001

CMD ["pnpm", "--filter", "@seedbook/web", "dev"]
