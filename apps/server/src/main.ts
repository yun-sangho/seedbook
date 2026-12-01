import { resolve } from "node:path";
import { closeDb } from "@seedbook/database";
import { startProduction } from "@server/production";

/**
 * 운영 서버 프로세스. 이미지는 빌드한 `dist/server.js` (이 파일)를 `node` 로 돌린다 (`Dockerfile`, 포트 3001 —
 * Caddy 가 넘긴다). dev 는 `scripts/dev-server.mjs` 가 `server.ts` 를 직접 띄운다.
 *
 * 듣기 전에 DB 마이그레이션을 적용한다 (`production.ts`). 실패하면 듣지 않고 1 로 끝난다.
 * `dist/` 는 `apps/server/` 바로 아래라 `public/`·소개 사이트 빌드·마이그레이션을 같은 상대 경로로 찾는다.
 * SIGTERM·SIGINT 를 받으면 새 연결을 받지 않고, 스케줄러 작업을 기다린 뒤 DB 연결을 닫고 끝낸다.
 */

const SERVER_ROOT = resolve(import.meta.dirname, "..");

let handle: Awaited<ReturnType<typeof startProduction>>;
try {
  handle = await startProduction({ serverRoot: SERVER_ROOT });
} catch (error) {
  console.error("[server] failed to start", error);
  process.exit(1);
}
console.log(`[server] listening on :${handle.port}`);

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[server] ${signal} received, shutting down`);
  try {
    await handle.close();
    await closeDb();
  } catch (error) {
    console.error("[server] error while shutting down", error);
  } finally {
    process.exit(0);
  }
}
process.once("SIGTERM", () => void shutdown("SIGTERM"));
process.once("SIGINT", () => void shutdown("SIGINT"));
