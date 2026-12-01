FROM node:24-slim AS base

RUN corepack enable && corepack prepare pnpm@8.15.6 --activate

WORKDIR /app

# --- Dependencies ---
FROM base AS deps

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/database/package.json ./packages/database/package.json
COPY packages/domain/package.json ./packages/domain/package.json
COPY packages/copy/package.json ./packages/copy/package.json
COPY packages/typescript-config/package.json ./packages/typescript-config/package.json
COPY packages/tailwind-config/package.json ./packages/tailwind-config/package.json
COPY packages/native-plugins/package.json ./packages/native-plugins/package.json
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
# 문구 규칙 (`@seedbook/copy/rules`) — 운영 명령 `notice:publish` 가 공지 본문을 앱 문구와 같은 규칙으로 검사한다.
COPY packages/copy/src/ ./packages/copy/src/
# 서버 (Hono): API·인증·소개 사이트 서빙·앱 경로 redirect.
COPY apps/server/ ./apps/server/
# 소개 사이트 (Vite). 빌드한 정적 파일(apps/site/dist)을 서버가 준다 (`apps/server/src/site/static-site.ts`).
COPY apps/site/ ./apps/site/
# 앱 화면 코드 (apps/mobile/src). 소개 사이트와 서버가 `@mobile/*` 로 가져다 쓴다 — 앱 화면 자체는 서빙하지 않는다
# (2026-12 모바일 웹 종료). 네이티브 프로젝트(android·ios)는 .dockerignore 로 뺀다.
COPY apps/mobile/ ./apps/mobile/

# 소개·약관 페이지를 미리 그린다 (apps/site/dist).
RUN pnpm --filter @seedbook/site build
# 서버와 그것이 쓰는 모든 코드·의존성을 묶는다 (apps/server/dist/server.js, 운영 명령 dist/cli.js — `vite.build.config.ts`).
RUN pnpm --filter @seedbook/server build

# --- Production ---
# node_modules 없이 묶은 서버 파일·`public/`·사이트 빌드·마이그레이션 SQL 만 담는다.
# 서버는 듣기 전에 마이그레이션을 적용하고(`src/production.ts`), `SCHEDULER=on` 이면 종목 수집·장 마감 작업을 돌린다
# (예전 stock-crawler 이미지가 하던 일). 운영 명령: docker compose exec web node apps/server/dist/cli.js <명령>
FROM node:24-slim AS production

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001
# `/api/health` 의 version (apps/server/src/app.ts `serverVersion`). 배포 워크플로가 커밋 sha 를 넘긴다.
ARG APP_BUILD=unknown
ENV SEEDBOOK_APP_BUILD=$APP_BUILD

# Run as non-root
RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs server

# 서버는 자기 자리(apps/server/dist)에서 `../public`·`../../site/dist`·`../../../packages/database/migrations` 를 읽는다
# (`src/main.ts`·`src/migrations-folder.ts`).
COPY --from=build --chown=server:nodejs /app/apps/server/dist ./apps/server/dist
COPY --from=build --chown=server:nodejs /app/apps/server/public ./apps/server/public
COPY --from=build --chown=server:nodejs /app/apps/site/dist ./apps/site/dist
COPY --from=build --chown=server:nodejs /app/packages/database/migrations ./packages/database/migrations

USER server

EXPOSE 3001

CMD ["node", "apps/server/dist/server.js"]
