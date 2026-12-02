import { describe, expect, it } from "vitest";
import { readReleasedSnapshots } from "../../scripts/snapshot-files";
import { deriveRecordId } from "../define-record";
import { parsePatch } from "../parse-patch";
import { sampleRecord } from "../samples";
import { createSnapshot } from "../snapshot";
import { uuidv5 } from "../uuid-v5";
import { validateDefinitions } from "../validate-definitions";
import { SCHEMA_VERSION } from "../version";
import {
  ACCOUNT_COUNTRIES,
  ACCOUNT_KINDS,
  ACCOUNT_KINDS_BY_COUNTRY,
  account,
  accountKindsOf,
  GOAL_STAGE_COUNT,
  goal,
  holding,
  LEGACY_ACCOUNT_KINDS,
  pickableAccountKinds,
  RECORDS,
  rebalancingAccount,
  rebalancingTask,
  recordTypesAt,
  settings,
  wish,
} from "./index";

const ACCOUNT_ID = "0b5e4e8c-5f3a-4c7e-9a51-6f0f2d1e8a11";
const REBALANCING_ID = "4f9d2c1a-7b3e-4e2f-8a6d-1c5b9e7f3a20";
const ACCOUNT_ROW_ID = "7a3f1c2e-9b4d-4e6a-8c5f-2d1e0f9a8b7c";
const ALLOCATION_ID = "5c6d7e8f-1a2b-4c3d-9e4f-6a7b8c9d0e1f";

describe("record definitions", () => {
  it("defines the twelve record types of the sync design", () => {
    expect(RECORDS.map((r) => r.type)).toEqual([
      "account",
      "holding",
      "cash",
      "portfolio",
      "allocation",
      "goal",
      "wish",
      "rebalancing",
      "rebalancingAccount",
      "rebalancingTask",
      "rebalancingOrder",
      "settings",
    ]);
  });

  it("has no definition mistakes", () => {
    expect(validateDefinitions(RECORDS)).toEqual([]);
  });

  it("can be described as a JSON snapshot", () => {
    const snapshot = createSnapshot(RECORDS, { schemaVersion: 1, minSchema: 1 });

    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
  });

  it("creates every record type from defaults plus the required fields only", () => {
    // 기본값이 없는 필드 = 생성 때 필수. 정의를 바꿔 이 목록이 바뀌면 확장 규칙(§7.4)을 확인한다.
    const required = Object.fromEntries(
      RECORDS.map((r) => [r.type, parsePatch(r, {}, { op: "create" }).rejected.map((x) => x.field)])
    );

    expect(required).toEqual({
      account: ["accountName", "color"],
      holding: ["market", "ticker", "name", "quantity"],
      cash: ["label", "amount"],
      portfolio: ["name", "color"],
      allocation: ["market", "ticker", "name", "targetPercent"],
      goal: ["seq", "stages"],
      wish: ["text"],
      rebalancing: ["portfolioId", "portfolioName", "startedAt"],
      rebalancingAccount: ["accountId", "accountName", "startCash", "tradableAmount"],
      rebalancingTask: [
        "allocationId",
        "market",
        "ticker",
        "name",
        "targetPercent",
        "startQuantity",
        "action",
        "amount",
        "price",
        "quantity",
      ],
      rebalancingOrder: ["quantity", "price", "orderedAt"],
      settings: [],
    });
  });
});

describe("goal", () => {
  const stage = (amount: number) => ({ amount, reachedAt: null });

  it("keeps the five stages of a goal", () => {
    const stages = Array.from({ length: GOAL_STAGE_COUNT }, (_, i) => stage(i + 1));
    expect(parsePatch(goal, { stages }, { op: "patch" }).rejected).toEqual([]);
  });

  it("rejects more than five stages", () => {
    const stages = Array.from({ length: GOAL_STAGE_COUNT + 1 }, (_, i) => stage(i + 1));
    expect(parsePatch(goal, { stages }, { op: "patch" }).rejected.map((r) => r.field)).toEqual([
      "stages",
    ]);
  });

  it("starts in progress (no end) with an unknown plant kind", () => {
    const result = parsePatch(goal, { seq: 1, stages: [stage(100)] }, { op: "create" });
    expect(result.patch).toMatchObject({ endedAt: null, plantKind: null, startedAt: null });
  });
});

describe("holding", () => {
  it("needs a market and a ticker (no name-only items)", () => {
    const rejected = parsePatch(
      holding,
      { market: "", ticker: " ", name: "삼성전자", quantity: 1 },
      { op: "create" }
    ).rejected.map((r) => r.field);
    expect(rejected).toEqual(["market", "ticker"]);
  });
});

describe("wish", () => {
  it("is written once and marked done later", () => {
    const result = parsePatch(wish, { text: "제주 여행" }, { op: "create" });
    expect(result.patch).toEqual({ text: "제주 여행", writtenAt: null, doneAt: null });
  });
});

describe("recordTypesAt", () => {
  it.each(readReleasedSnapshots().map((s) => [s.schemaVersion, s] as const))(
    "lists the record types of released snapshot v%s",
    (version, snapshot) => {
      expect(recordTypesAt(version).sort()).toEqual(Object.keys(snapshot.records).sort());
    }
  );

  it("lists every record type at the current version", () => {
    expect(recordTypesAt(SCHEMA_VERSION)).toEqual(RECORDS.map((r) => r.type));
  });
});

describe("sampleRecord", () => {
  it.each(RECORDS.map((r) => [r.type, r] as const))("makes a valid %s", (_, definition) => {
    const sample = sampleRecord(definition);

    expect(parsePatch(definition, sample, { op: "create" })).toEqual({
      patch: sample,
      rejected: [],
    });
  });
});

describe("deriveRecordId", () => {
  it("gives one account row per account in a rebalancing", () => {
    const fields = { accountId: ACCOUNT_ID };
    const a = deriveRecordId(rebalancingAccount, { parentId: REBALANCING_ID, fields });
    expect(a).toBe(deriveRecordId(rebalancingAccount, { parentId: REBALANCING_ID, fields }));
    expect(a).toBe(uuidv5(REBALANCING_ID, ACCOUNT_ID));
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("keys a task by its account row and allocation", () => {
    const task = (allocationId: string, parentId = ACCOUNT_ROW_ID) =>
      deriveRecordId(rebalancingTask, { parentId, fields: { allocationId } });
    expect(task(ALLOCATION_ID)).toBe(uuidv5(ACCOUNT_ROW_ID, ALLOCATION_ID));
    // 같은 종목을 두 계좌에서 사고팔아도 (계좌 줄이 다르다) 겹치지 않는다.
    expect(task(ALLOCATION_ID)).not.toBe(task(ALLOCATION_ID, REBALANCING_ID));
  });

  it("gives the same goal id for the same portfolio and order", () => {
    const goalId = (seq: number) => deriveRecordId(goal, { parentId: ACCOUNT_ID, fields: { seq } });
    expect(goalId(1)).toBe(goalId(1));
    expect(goalId(1)).not.toBe(goalId(2));
    expect(goalId(1)).toBe(uuidv5(ACCOUNT_ID, "goal:1"));
  });

  it("uses the user id for settings", () => {
    expect(deriveRecordId(settings, { userId: "user-1", fields: {} })).toBe("user-1");
  });
});

describe("account country and kinds", () => {
  it("has a kind table for every country", () => {
    for (const country of ACCOUNT_COUNTRIES) expect(accountKindsOf(country)).not.toBeNull();
  });

  it("lists the KR kinds", () => {
    expect(ACCOUNT_KINDS_BY_COUNTRY.KR.kinds).toEqual([
      "general",
      "isa",
      "irp",
      "pension",
      "other",
    ]);
  });

  it("only lets a new account pick kinds its country table has", () => {
    for (const country of ACCOUNT_COUNTRIES) {
      const kinds: readonly string[] = ACCOUNT_KINDS_BY_COUNTRY[country].kinds;
      for (const kind of pickableAccountKinds(country)) expect(kinds).toContain(kind);
    }
  });

  it("accepts every table kind and every legacy kind in accountKind", () => {
    const kinds = [
      ...Object.values(ACCOUNT_KINDS_BY_COUNTRY).flatMap((row) => row.kinds),
      ...LEGACY_ACCOUNT_KINDS,
    ];
    expect([...ACCOUNT_KINDS].sort()).toEqual([...new Set(kinds)].sort());
  });

  it("does not know a country it has no table for", () => {
    expect(accountKindsOf("US")).toBeNull();
    expect(accountKindsOf("toString")).toBeNull();
  });

  it("defaults a new account to KR", () => {
    const parsed = parsePatch(account, { accountName: "계좌", color: "#000000" }, { op: "create" });
    expect(parsed.rejected).toEqual([]);
    expect(parsed.patch.country).toBe("KR");
  });
});
