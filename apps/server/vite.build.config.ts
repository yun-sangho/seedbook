import { resolve } from "node:path";
import { defineConfig } from "vite";

/**
 * 운영 서버 빌드: `src/main.ts` 와 그것이 쓰는 모든 코드(database·domain·앱 코드 몇 개·node_modules 의존성)를
 * `dist/server.js` 로, 운영 명령(`src/cli.ts` — 작업 수동 실행·마이그레이션·backfill)을 `dist/cli.js` 로 묶는다.
 * 둘이 같이 쓰는 코드는 `dist/chunks/`. 이미지는 `dist/` 와 `public/`·사이트 빌드·마이그레이션 SQL 만 담고
 * node_modules 를 두지 않는다 (`Dockerfile`). 별칭은 vitest 설정·`scripts/server-loader.mjs` 와 같다.
 *
 *   pnpm --filter @seedbook/server build   →   node apps/server/dist/server.js · node apps/server/dist/cli.js <명령>
 */
const ROOT = import.meta.dirname;

export default defineConfig({
  root: ROOT,
  logLevel: "warn",
  // `public/` 은 서버가 그 자리에서 읽는다 (`main.ts`) — 빌드 결과에 복사하지 않는다.
  publicDir: false,
  resolve: {
    alias: {
      "@server": resolve(ROOT, "src"),
      "@mobile": resolve(ROOT, "../mobile/src"),
      "@site": resolve(ROOT, "../site/src"),
      "@seedbook/database": resolve(ROOT, "../../packages/database/src"),
      "@seedbook/domain": resolve(ROOT, "../../packages/domain/src"),
    },
  },
  // database 패키지 소스는 CommonJS 로 쓰여 `__dirname` 을 읽는다 — ESM 묶음에서는 이 파일의 폴더.
  define: { __dirname: "import.meta.dirname" },
  ssr: { target: "node", noExternal: true },
  build: {
    ssr: true,
    outDir: "dist",
    emptyOutDir: true,
    target: "node24",
    minify: false,
    rolldownOptions: {
      input: { server: "src/main.ts", cli: "src/cli.ts" },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name]-[hash].js",
        format: "es",
      },
      onwarn(warning, warn) {
        // 앱 코드의 "use client" — 서버에서는 뜻이 없다.
        if (warning.code === "MODULE_LEVEL_DIRECTIVE") return;
        warn(warning);
      },
    },
  },
});
