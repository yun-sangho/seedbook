import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

/**
 * drizzle 마이그레이션(`packages/database/migrations`)을 적용한다. 운영 서버가 듣기 전에 부르고
 * (`apps/server/src/production.ts`), dev 는 `pnpm dev`·`db:migrate` (`scripts/migrate.ts`) 가 부른다.
 *
 * - 연결 하나(`max: 1`)로 세션 advisory lock 을 잡고 적용한 뒤 푼다. 여러 서버가 같이 뜨면 뒤에 온 쪽은 앞의
 *   적용이 끝날 때까지 기다렸다가 적용할 것이 없음을 보고 지나간다 (drizzle 은 적용 기록 `__drizzle_migrations`
 *   만 보고 잠그지 않는다). 프로세스가 죽으면 연결이 끊겨 잠금도 풀린다.
 * - 적용할 것이 없으면 아무것도 하지 않는다. 실패하면 던진다 — 서버는 뜨지 않는다.
 * - 풀러 호환: `prepare: false` (Supabase session pooler 는 세션을 쥐므로 advisory lock 이 그대로 된다).
 */

/** `pg_advisory_lock` 키 — `hashtextextended('seedbook:migrations', 0)`. 작업 잠금(`job_run:…`)과 겹치지 않는다. */
const MIGRATION_LOCK = "seedbook:migrations";

export interface MigrateOptions {
  url: string;
  migrationsFolder: string;
  log?: (message: string) => void;
}

export async function runMigrations({
  url,
  migrationsFolder,
  log = () => {},
}: MigrateOptions): Promise<void> {
  const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    log("waiting for the migration lock");
    await client`select pg_advisory_lock(hashtextextended(${MIGRATION_LOCK}, 0))`;
    try {
      log("applying drizzle migrations");
      await migrate(drizzle(client), { migrationsFolder });
      log("drizzle migrations applied");
    } finally {
      await client`select pg_advisory_unlock(hashtextextended(${MIGRATION_LOCK}, 0))`;
    }
  } finally {
    await client.end({ timeout: 5 });
  }
}

/** 마이그레이션은 직접 연결(`DIRECT_URL`)이 있으면 그것으로, 없으면 `DATABASE_URL` 로. */
export function migrationUrlFromEnv(env: Record<string, string | undefined> = process.env): string {
  const url = env.DIRECT_URL || env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL or DIRECT_URL must be set");
  return url;
}
