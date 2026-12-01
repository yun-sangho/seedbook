/// <reference types="vitest" />

import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { failureLogPlugin } from "../server/test/failure-log/failure-log";

export default defineConfig({
  plugins: [react(), failureLogPlugin(resolve(__dirname, ".vitest-failures"))],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    // SEED 컴포넌트는 자기 CSS 를 import 한다 — Node 가 직접 읽지 못해 Vite 로 변환한다.
    server: { deps: { inline: [/@seed-design\//] } },
    include: ["**/*.{test,spec}.{js,jsx,ts,tsx}"],
    // .next/standalone/** is excluded because Next.js's file tracer copies
    // workspace source (including *.test.ts) into that directory, and vitest
    // would otherwise try to run those copies with unresolvable imports.
    // *.db.test.ts 는 실제 Postgres 가 필요해 `test:db` (vitest.db.config.ts) 로 따로 돈다.
    exclude: ["**/node_modules/**", "e2e/**", "**/.next/**", "**/*.db.test.ts"],
    coverage: {
      reporter: ["text", "json", "html"],
    },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname),
      "@web": resolve(__dirname),
      "@server": resolve(__dirname, "../server/src"),
      // 앱 코드 (apps/mobile/src). 소개 사이트·서버·대조 테스트가 같이 쓴다.
      "@mobile": resolve(__dirname, "../mobile/src"),
      // 소개 사이트 (apps/site/src). 사이트 빌드 결과를 주는 catch-all 이 주소 규칙을 같이 쓴다.
      "@site": resolve(__dirname, "../site/src"),
      // tsconfig paths 와 같이 소스를 본다 — database 패키지를 빌드(dist)하지 않아도 테스트가 돈다.
      "@seedbook/database": resolve(__dirname, "../../packages/database/src"),
      // 서버·앱 공용 순수 로직. `@seedbook/domain/legal` 같은 하위 경로도 src 아래로 간다.
      "@seedbook/domain": resolve(__dirname, "../../packages/domain/src"),
    },
  },
});
