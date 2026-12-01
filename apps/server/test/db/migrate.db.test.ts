import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runMigrations } from "@seedbook/database/migrate";
import { migrationsFolder } from "@server/migrations-folder";
import postgres from "postgres";
import { testDatabaseUrl } from "./test-database-url";

/**
 * 운영 서버가 듣기 전에 돌리는 마이그레이션(`runMigrations`)을 빈 DB 에 적용한다. 테스트 DB 옆에 이 파일만 쓰는
 * 빈 DB(`…_migrate_test`)를 만들고 끝에 지운다.
 */
const MIGRATIONS = migrationsFolder(resolve(__dirname, "../.."));
const journal = JSON.parse(readFileSync(resolve(MIGRATIONS, "meta/_journal.json"), "utf8")) as {
  entries: unknown[];
};

const testUrl = new URL(testDatabaseUrl());
const dbName = `${testUrl.pathname.slice(1).replace(/_test$/, "")}_migrate_test`;
const url = new URL(testUrl);
url.pathname = `/${dbName}`;
const adminUrl = new URL(testUrl);
adminUrl.pathname = "/postgres";
const admin = postgres(adminUrl.toString(), { max: 1, onnotice: () => {} });

async function dropScratchDb(): Promise<void> {
  await admin.unsafe(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
}

async function appliedCount(): Promise<number> {
  const client = postgres(url.toString(), { max: 1, onnotice: () => {} });
  try {
    const [row] = await client<{ count: number }[]>`
      select count(*)::int as count from drizzle.__drizzle_migrations`;
    return row?.count ?? 0;
  } finally {
    await client.end();
  }
}

afterAll(async () => {
  await dropScratchDb();
  await admin.end();
});

describe("runMigrations", () => {
  it("applies every migration once when two servers start together", async () => {
    await dropScratchDb();
    await admin.unsafe(`CREATE DATABASE "${dbName}"`);
    await Promise.all([
      runMigrations({ url: url.toString(), migrationsFolder: MIGRATIONS }),
      runMigrations({ url: url.toString(), migrationsFolder: MIGRATIONS }),
    ]);
    expect(await appliedCount()).toBe(journal.entries.length);
  });

  it("is a no-op when nothing is new", async () => {
    const before = await appliedCount();
    await runMigrations({ url: url.toString(), migrationsFolder: MIGRATIONS });
    expect(await appliedCount()).toBe(before);
  });

  it("throws when the migrations cannot be read", async () => {
    await expect(
      runMigrations({ url: url.toString(), migrationsFolder: resolve(MIGRATIONS, "missing") })
    ).rejects.toThrow();
  });
});
