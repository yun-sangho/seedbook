/**
 * Drizzle 마이그레이션 적용 (`pnpm --filter @seedbook/database db:migrate`, `pnpm dev` 가 슬롯 DB 에 부른다).
 * 운영은 서버가 듣기 전에 같은 함수(`src/migrate.ts`, advisory lock)로 적용한다 — `apps/server/src/production.ts`.
 *
 * DIRECT_URL 이 설정되어 있으면 그것을, 없으면 DATABASE_URL 을 사용한다.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrationUrlFromEnv, runMigrations } from "../src/migrate";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

runMigrations({
  url: migrationUrlFromEnv(),
  migrationsFolder: path.resolve(__dirname, "../migrations"),
  log: (message) => console.log(`[migrate] ${message}`),
}).catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
