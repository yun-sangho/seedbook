import { schema } from "@seedbook/database";
import { RECORDS } from "@seedbook/domain";
import { getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { DEV_SCENARIOS } from "./scenarios";
import { SEED_PLAN } from "./seed-plan";

/** `schema.ts` 가 만드는 모든 표 이름. */
const SCHEMA_TABLES = Object.values(schema)
  .filter((value) => is(value, PgTable))
  .map((table) => getTableName(table as PgTable))
  .sort();

describe("dev seed plan", () => {
  it("classifies every table in schema.ts (add the new table to seed-plan.ts)", () => {
    const missing = SCHEMA_TABLES.filter((name) => !(name in SEED_PLAN));
    expect(missing).toEqual([]);
  });

  it("has no entry for a table that no longer exists", () => {
    const stale = Object.keys(SEED_PLAN).filter((name) => !SCHEMA_TABLES.includes(name));
    expect(stale).toEqual([]);
  });

  it("seeds every sync record type from the scenarios", () => {
    const notSeeded = RECORDS.filter((d) => SEED_PLAN[d.table]?.by !== "scenarios").map(
      (d) => d.type
    );
    expect(notSeeded).toEqual([]);
  });

  it("gives a reason for every table it does not seed", () => {
    for (const [name, entry] of Object.entries(SEED_PLAN)) {
      if (entry.by === "none") expect(entry.reason.trim(), name).not.toBe("");
    }
  });
});

describe("dev scenarios", () => {
  it("have unique, URL-safe names", () => {
    const names = DEV_SCENARIOS.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^[a-z][a-z0-9-]*$/);
  });
});
