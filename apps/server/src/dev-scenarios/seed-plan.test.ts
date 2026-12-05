import { GOAL_STEP_COUNT } from "@mobile/features/portfolio/types/constants";
import type { GoalItem } from "@mobile/features/portfolio/types/types";
import { storedGoalIncrease } from "@mobile/features/portfolio/utils/goal-presets";
import { schema } from "@seedbook/database";
import { RECORDS } from "@seedbook/domain";
import { getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { ScenarioRecords } from "./builder";
import { DEV_SCENARIOS } from "./scenarios";
import { deviceStateOf } from "./seed";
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

  /** 종가가 만원 단위가 아니어야 금액이 딱 떨어지지 않는 경우도 본다. */
  function goalRecords(name: string) {
    const scenario = DEV_SCENARIOS.find((s) => s.name === name);
    const b = new ScenarioRecords(name, {
      userId: "probe",
      now: new Date("2026-12-05T03:00:00.000Z"),
      stock: (ticker) => ({ market: "KOSPI", ticker, name: ticker, close: 12_345 }),
    });
    scenario?.build?.(b);
    return b.records.filter((r) => r.type === "goal");
  }

  // 앱이 목표를 정하는 길(목표 정하기 화면)과 같은 모양이어야 한다 — 네 단계, 출발 금액, 정한 방식.
  it.each(DEV_SCENARIOS.map((s) => s.name))("%s saves goals the way the app sets them", (name) => {
    for (const goal of goalRecords(name)) {
      const fields = goal.fields as unknown as Pick<
        GoalItem,
        "stages" | "startValue" | "increaseUnit" | "increaseValue"
      >;
      expect(fields.stages, goal.id).toHaveLength(GOAL_STEP_COUNT);
      expect(fields.startValue, goal.id).not.toBeNull();
      expect(storedGoalIncrease(fields), goal.id).not.toBeNull();
    }
  });
});

describe("deviceStateOf", () => {
  it("turns the server drift dates into the device drift start (KST midnight)", () => {
    expect(
      deviceStateOf({
        driftStates: [
          { portfolioId: "a", driftSince: "2026-11-28", lastOkOn: null, notifiedDays: 7 },
          { portfolioId: "b", driftSince: null, lastOkOn: "2026-12-04", notifiedDays: null },
        ],
      })
    ).toEqual({ driftSince: { a: "2026-11-27T15:00:00.000Z" } });
  });
});
