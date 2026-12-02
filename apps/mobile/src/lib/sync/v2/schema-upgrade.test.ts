import { SCHEMA_VERSION, uuidv5 } from "@seedbook/domain";
import { describe, expect, it } from "vitest";
import { SYNC_STATE_KEY } from "./record-layer";
import { type LocalRecord, type RecordMap, recordKey } from "./records";
import {
  DEVICE_SCHEMA_KEY,
  deviceSchemaVersion,
  planRecordUpgrade,
  upgradeSyncState,
} from "./schema-upgrade";
import { emptySyncState, type SyncState } from "./sync-state";
import { memoryDevice } from "./testing";

const A = "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
const P = "0b5e4e8c-5f3a-4c7e-9a51-6f0f2d1e8a11";
const R = "4f9d2c1a-7b3e-4e2f-8a6d-1c5b9e7f3a20";
const OLD_TASK = uuidv5(R, "alloc-1");
const NEW_TASK = uuidv5(R, `${A}:alloc-1`);

const map = (records: LocalRecord[]): RecordMap =>
  new Map(records.map((r) => [recordKey(r.type, r.id), r]));

const v4Account: LocalRecord = {
  type: "account",
  id: A,
  parentId: null,
  sortKey: "a0",
  fields: {
    accountName: "연금",
    accountType: "연금저축 계좌",
    currency: "원",
    initialInvestment: 1_000_000,
    currentValue: 1_200_000,
    note: "",
    color: "#3b82f6",
    portfolioId: P,
  },
};

const v4Rebalancing: LocalRecord = {
  type: "rebalancing",
  id: R,
  parentId: null,
  sortKey: "a0",
  fields: {
    accountId: A,
    accountName: "연금",
    portfolioId: P,
    portfolioName: "안정형",
    cashDelta: 0,
    startedAt: "2026-11-20T00:00:00.000Z",
    completedAt: null,
    result: null,
  },
};

const v4Task: LocalRecord = {
  type: "rebalancingTask",
  id: OLD_TASK,
  parentId: R,
  sortKey: "a0",
  fields: {
    allocationId: "alloc-1",
    market: "KOSPI",
    ticker: "005930",
    name: "삼성전자",
    action: "매수",
    amount: 70_000,
    price: 70_000,
    quantity: 1,
    priceAsOf: null,
    priceKind: null,
    executedQuantity: null,
    executedPrice: null,
    orderedQuantity: null,
    orderedPrice: null,
    filledQuantity: null,
    filledAmount: null,
    done: true,
  },
};

const v4Record: LocalRecord = {
  type: "accountRecord",
  id: uuidv5(A, "2026-11-20"),
  parentId: A,
  sortKey: null,
  fields: { date: "2026-11-20", initialInvestment: 1, currentValue: 2 },
};

describe("deviceSchemaVersion", () => {
  it("treats a device without the mark as v4", () => {
    expect(deviceSchemaVersion(null)).toBe(4);
    expect(deviceSchemaVersion("x")).toBe(4);
    expect(deviceSchemaVersion("5")).toBe(5);
  });
});

describe("planRecordUpgrade", () => {
  it("rewrites v4 records, moves the task to its new key and leaves removed types alone", () => {
    const changes = planRecordUpgrade(map([v4Account, v4Rebalancing, v4Task, v4Record]), 4);
    expect(changes.filter((c) => c.op === "delete")).toEqual([
      { op: "delete", type: "rebalancingTask", id: OLD_TASK },
    ]);
    const puts = changes.flatMap((c) => (c.op === "put" ? [[c.type, c.id]] : []));
    expect(puts).toEqual([
      ["account", A],
      ["rebalancing", R],
      ["rebalancingAccount", uuidv5(R, A)],
      ["rebalancingTask", NEW_TASK],
    ]);
  });

  it("does nothing for records already in the current shape", () => {
    expect(planRecordUpgrade(map([v4Account]), SCHEMA_VERSION)).toEqual([]);
  });
});

describe("upgradeSyncState", () => {
  it("upgrades the shadow and keeps only the real local edits in the outbox", () => {
    const state: SyncState = {
      ...emptySyncState("2026-11-30T00:00:00.000Z"),
      shadow: {
        [recordKey("account", A)]: {
          parentId: null,
          changeSeq: "10",
          sortKey: "a0",
          fields: v4Account.fields,
        },
      },
      // 옛 모양의 보내지 못한 변경 (계좌 이름).
      outbox: {
        [recordKey("account", A)]: {
          type: "account",
          id: A,
          op: "patch",
          parentId: null,
          fields: { accountName: "노후 연금", currentValue: 1_300_000 },
          seq: 1,
        },
      },
      seq: 1,
    };
    const local = map([
      {
        ...v4Account,
        fields: {
          ...v4Account.fields,
          accountName: "노후 연금",
          accountKind: "pension",
          principal: 1_000_000,
        },
      },
    ]);
    const next = upgradeSyncState(state, 4, local);
    expect(next.shadow[recordKey("account", A)]?.fields).toMatchObject({
      accountKind: "pension",
      principal: 1_000_000,
    });
    expect(next.outbox[recordKey("account", A)]).toMatchObject({
      op: "patch",
      fields: { accountName: "노후 연금" },
    });
  });
});

describe("record layer", () => {
  it("upgrades a v4 device once before the first read", async () => {
    const device = memoryDevice({ cloud: false });
    device.kv.setItem(
      "seedbook.records",
      JSON.stringify({
        v: 1,
        stored: ["account", "rebalancing", "rebalancingTask"],
        records: Object.fromEntries(
          [v4Account, v4Rebalancing, v4Task].map((r) => [recordKey(r.type, r.id), r])
        ),
      })
    );

    const records = await device.layer.loadRecords();

    expect(records.get(recordKey("account", A))?.fields).toMatchObject({
      accountKind: "pension",
      principal: 1_000_000,
    });
    expect(records.get(recordKey("rebalancingTask", NEW_TASK))?.fields).toMatchObject({
      accountId: A,
      action: "buy",
      status: "filled",
    });
    expect(records.has(recordKey("rebalancingTask", OLD_TASK))).toBe(false);
    expect(records.get(recordKey("rebalancingAccount", uuidv5(R, A)))?.fields).toMatchObject({
      accountId: A,
      accountName: "연금",
    });
    expect(device.kv.getItem(DEVICE_SCHEMA_KEY)).toBe(String(SCHEMA_VERSION));
    // 로컬 모드는 동기화 상태를 만들지 않는다.
    expect(device.kv.getItem(SYNC_STATE_KEY)).toBeNull();
    expect(JSON.parse(device.kv.getItem("seedbook.records") ?? "{}").sync).toBeUndefined();
  });
});
