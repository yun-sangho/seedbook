import { describe, expect, it } from "vitest";
import { databaseTarget, devDatabaseProblem } from "./guard";

describe("databaseTarget", () => {
  it("reads host and database name, with or without credentials", () => {
    expect(databaseTarget("postgresql://seedbook:p@ss@127.0.0.1:5432/seedbook_s4")).toEqual({
      host: "127.0.0.1",
      name: "seedbook_s4",
    });
    expect(databaseTarget("postgres://localhost/seedbook_test?sslmode=disable")).toEqual({
      host: "localhost",
      name: "seedbook_test",
    });
  });
});

describe("devDatabaseProblem", () => {
  const local = "postgresql://seedbook:seedbook@127.0.0.1:5432/seedbook";

  it("allows the main, slot and test dev databases", () => {
    for (const name of ["seedbook", "seedbook_s4", "seedbook_test", "seedbook_s4_test"]) {
      expect(
        devDatabaseProblem({ DATABASE_URL: `postgresql://u:p@127.0.0.1:5432/${name}` }),
        name
      ).toBeNull();
    }
    expect(
      devDatabaseProblem({ DATABASE_URL: "postgresql://u:p@postgres:5432/seedbook" })
    ).toBeNull();
  });

  it("refuses production", () => {
    expect(devDatabaseProblem({ NODE_ENV: "production", DATABASE_URL: local })).not.toBeNull();
  });

  it("refuses a remote database even with a dev-looking name", () => {
    expect(
      devDatabaseProblem({
        DATABASE_URL: "postgresql://u:p@aws-0-ap-northeast-2.pooler.supabase.com:5432/seedbook",
      })
    ).toMatch(/로컬 DB 가 아니다/);
  });

  it("refuses a local database that is not a dev database", () => {
    expect(
      devDatabaseProblem({ DATABASE_URL: "postgresql://u:p@127.0.0.1:5432/postgres" })
    ).toMatch(/dev·테스트 DB 가 아니다/);
  });

  it("refuses a missing DATABASE_URL", () => {
    expect(devDatabaseProblem({})).not.toBeNull();
  });
});
