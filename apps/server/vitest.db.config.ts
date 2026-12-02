/// <reference types="vitest" />

import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

/**
 * DB 통합 테스트 (`*.db.test.ts`). 실제 Postgres 가 필요하다:
 *
 *   pnpm db:dev:up                          # 로컬 postgres
 *   pnpm --filter @seedbook/server test:db
 *
 * 기본 `test` 실행에서는 제외된다 (vitest.config.ts).
 */
export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["**/*.db.test.ts"],
    exclude: ["**/node_modules/**"],
    globalSetup: ["./test/db/global-setup.ts"],
    // 테스트 파일들이 같은 DB 를 쓴다 — 사용자 단위로 격리하지만 연결 수를 아끼려고 순차 실행.
    fileParallelism: false,
  },
  resolve: {
    alias: {
      "@server": resolve(__dirname, "src"),
      "@test": resolve(__dirname, "test"),
      // 앱 코드 (apps/mobile/src). 서버·대조 테스트가 같이 쓴다.
      "@mobile": resolve(__dirname, "../mobile/src"),
      // 소개 사이트 (apps/site/src) — 테스트만 쓴다 (운영 Caddy 예시 대조, `test/deploy/caddy-config.test.ts`).
      "@site": resolve(__dirname, "../site/src"),
      // tsconfig paths 와 같이 소스를 본다 — database 패키지를 빌드(dist)하지 않아도 테스트가 돈다.
      "@seedbook/database": resolve(__dirname, "../../packages/database/src"),
      "@seedbook/domain": resolve(__dirname, "../../packages/domain/src"),
    },
  },
});
