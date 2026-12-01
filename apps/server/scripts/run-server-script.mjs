#!/usr/bin/env node
// 서버 코드(`server/`, `@seedbook/database`·`@mobile/*` 소스)를 쓰는 TS 스크립트를 돌린다:
//   node scripts/run-server-script.mjs <스크립트.ts> [인자…]
// 불러오기는 `server-loader.mjs` (Vite SSR 모듈 로더, vitest 와 같은 별칭·변환).
import { resolve } from "node:path";
import { createServerLoader, SERVER_ROOT } from "./server-loader.mjs";

const [script, ...args] = process.argv.slice(2);
if (!script) {
  console.error("usage: run-server-script.mjs <script.ts> [args…]");
  process.exit(2);
}

const server = await createServerLoader();
process.argv = [process.argv[0], resolve(SERVER_ROOT, script), ...args];
try {
  await server.ssrLoadModule(resolve(SERVER_ROOT, script));
} finally {
  await server.close();
}
