#!/usr/bin/env node
// 서버 코드(`server/`, `@seedbook/database`·`@mobile/*` 소스)를 쓰는 TS 스크립트를 돌린다:
//   node scripts/run-server-script.mjs <스크립트.ts> [인자…]
// Vite 의 SSR 모듈 로더로 vitest 와 같은 별칭(`vitest.db.config.ts`)·변환을 쓴다 — tsx 로 직접 돌리면 database 패키지
// 소스가 CommonJS 로 읽혀 이름 있는 import 가 깨진다.
import { dirname, resolve } from "node:path";
// vite 는 vitest 를 거쳐 쓴다 (apps/server 에서 바로 보이는 의존성이 아니다).
import { createViteServer } from "vitest/node";

const [script, ...args] = process.argv.slice(2);
if (!script) {
  console.error("usage: run-server-script.mjs <script.ts> [args…]");
  process.exit(2);
}

const root = resolve(import.meta.dirname, "..");

/** vitest 처럼 소스 모듈마다 `__dirname`·`__filename` 을 둔다 (database 패키지 소스는 CommonJS 로 쓴다). */
const commonJsPaths = {
  name: "seedbook:commonjs-paths",
  transform(code, id) {
    if (id.includes("/node_modules/") || !/\b__(dirname|filename)\b/.test(code)) return null;
    const file = id.split("?")[0];
    return `const __dirname = ${JSON.stringify(dirname(file))}, __filename = ${JSON.stringify(file)};\n${code}`;
  },
};
const server = await createViteServer({
  root,
  configFile: false,
  logLevel: "error",
  appType: "custom",
  plugins: [commonJsPaths],
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  resolve: {
    alias: {
      "@server": resolve(root, "src"),
      "@test": resolve(root, "test"),
      "@mobile": resolve(root, "../mobile/src"),
      "@seedbook/database": resolve(root, "../../packages/database/src"),
      "@seedbook/domain": resolve(root, "../../packages/domain/src"),
    },
  },
});
process.argv = [process.argv[0], resolve(root, script), ...args];
try {
  await server.ssrLoadModule(resolve(root, script));
} finally {
  await server.close();
}
