/// <reference types="vitest" />

import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import { failureLogPlugin } from "./test/failure-log/failure-log";

/** 서버 단위 테스트. `*.db.test.ts` 는 실제 Postgres 가 필요해 `test:db` (vitest.db.config.ts) 로 따로 돈다. */
export default defineConfig({
  plugins: [failureLogPlugin(resolve(__dirname, ".vitest-failures"))],
  test: {
    globals: true,
    // 대조 테스트(test/domain-contract)가 앱 코드(브라우저 API 를 쓰는 store 등)를 import 한다.
    environment: "jsdom",
    include: ["**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/*.db.test.ts"],
  },
  resolve: {
    alias: {
      "@server": resolve(__dirname, "src"),
      "@test": resolve(__dirname, "test"),
      // 앱 코드 (apps/mobile/src). 서버·대조 테스트가 같이 쓴다.
      "@mobile": resolve(__dirname, "../mobile/src"),
      // 소개 사이트 (apps/site/src) — 서버가 사이트 빌드 결과를 줄 때 페이지 주소 규칙을 같이 쓴다.
      "@site": resolve(__dirname, "../site/src"),
      // tsconfig paths 와 같이 소스를 본다 — database 패키지를 빌드(dist)하지 않아도 테스트가 돈다.
      "@seedbook/database": resolve(__dirname, "../../packages/database/src"),
      // 서버·앱 공용 순수 로직. `@seedbook/domain/legal` 같은 하위 경로도 src 아래로 간다.
      "@seedbook/domain": resolve(__dirname, "../../packages/domain/src"),
    },
  },
});
