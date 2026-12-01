import { resolve } from "node:path";
import { migrationUrlFromEnv, runMigrations } from "@seedbook/database/migrate";
import { migrationsFolder } from "@server/migrations-folder";
import { type ServerHandle, startServer } from "@server/server";

/**
 * 운영 서버 시작 순서: DB 마이그레이션 → 듣기·스케줄러 (`main.ts` 가 부른다).
 *
 * 마이그레이션이 실패하면 던진다 — 듣지 않고 프로세스가 끝난다 (compose 가 다시 띄운다). 옛 스키마로 요청을 받거나
 * 작업을 돌리지 않게. 여러 서버가 같이 떠도 마이그레이션은 한 번만 적용된다 (`runMigrations` 의 advisory lock).
 *
 * 폴더는 `apps/server/` 를 기준으로 찾는다 — 레포와 이미지(`Dockerfile`)가 같은 자리다:
 * `public/`, `../site/dist`, `../../packages/database/migrations`.
 */

export interface ProductionOptions {
  /** `apps/server` 폴더. */
  serverRoot: string;
  env?: NodeJS.ProcessEnv;
  migrate?: typeof runMigrations;
  start?: typeof startServer;
  log?: (message: string) => void;
}

const DEFAULT_PORT = 3001;

export async function startProduction({
  serverRoot,
  env = process.env,
  migrate = runMigrations,
  start = startServer,
  log = (message) => console.log(`[server] ${message}`),
}: ProductionOptions): Promise<ServerHandle> {
  await migrate({
    url: migrationUrlFromEnv(env),
    migrationsFolder: migrationsFolder(serverRoot),
    log: (message) => log(`migrate: ${message}`),
  });
  return start({
    port: Number(env.PORT || DEFAULT_PORT),
    env,
    siteDist: resolve(serverRoot, "../site/dist"),
    publicDir: resolve(serverRoot, "public"),
  });
}
