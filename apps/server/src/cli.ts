import { resolve } from "node:path";
import { closeDb, db } from "@seedbook/database";
import { runCli } from "@server/cli/commands";
import { migrationsFolder } from "@server/migrations-folder";

/**
 * 서버 운영 명령의 진입점 (`cli/commands.ts`). 운영 이미지는 `dist/cli.js` 로 묶어 둔다:
 *
 *   docker compose exec web node apps/server/dist/cli.js job daily-close
 *
 * web 컨테이너의 `DB_POOL_MAX` (서버 풀) 를 물려받지 않고 연결 2개만 쓴다 — `job` 이 잠금 트랜잭션에 하나,
 * 작업에 하나를 쓴다 (`CLI_DB_POOL_MAX` 로 바꾼다). Supabase 연결 한도는 `docker-compose.yml` 참고.
 */
process.env.DB_POOL_MAX = process.env.CLI_DB_POOL_MAX || "2";

// dev (`run-server-script.mjs` 로 소스를 직접 읽음) 와 운영(`dist/cli.js`) 모두 `apps/server` 바로 아래다.
const SERVER_ROOT = resolve(import.meta.dirname, "..");

let code = 1;
try {
  code = await runCli(process.argv.slice(2), {
    db,
    env: process.env,
    now: () => new Date(),
    migrationsFolder: migrationsFolder(SERVER_ROOT),
    out: (line) => console.log(line),
  });
} catch (error) {
  console.error(error);
} finally {
  await closeDb().catch(() => {});
}
process.exit(code);
