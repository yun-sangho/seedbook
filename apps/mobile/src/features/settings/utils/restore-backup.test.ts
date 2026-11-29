import {
  ACCOUNT_A,
  envelope,
  investmentState,
  PORTFOLIO,
  portfolioState,
} from "@mobile/lib/native/device-db/testing/envelope-fixtures";
import { type BackupRecord, buildRecordBackup } from "@mobile/lib/sync/v2/backup";
import { applyChangesToMap } from "@mobile/lib/sync/v2/changes";
import type { RecordMap } from "@mobile/lib/sync/v2/records";
import { composeStore, INVESTMENT_STORE, PORTFOLIO_STORE } from "@mobile/lib/sync/v2/store-records";
import { memoryDevice } from "@mobile/lib/sync/v2/testing";
import { deriveRecordId, goal, SCHEMA_VERSION } from "@seedbook/domain";
import { describe, expect, it } from "vitest";
import { backupAccountTag } from "./backup-ids";
import { planBackupImport, prepareBackupImport } from "./restore-backup";

const USER = "user-1";
const noOwnIds = async () => new Set<string>();

async function deviceWithData(): Promise<RecordMap> {
  const { layer } = memoryDevice({ cloud: false });
  await layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6));
  await layer.saveStore(PORTFOLIO_STORE, envelope(portfolioState(), 3));
  return layer.loadRecords();
}

async function restore(raw: unknown, current: RecordMap = new Map()) {
  const prepared = await prepareBackupImport(raw, {
    userId: USER,
    current,
    fetchOwnIds: noOwnIds,
  });
  if (!prepared.ok) throw new Error(prepared.reason);
  return applyChangesToMap(current, planBackupImport(prepared.plan, current));
}

describe("backup import", () => {
  it("restores this account's record backup with ids and unknown fields as they were", async () => {
    const records = await deviceWithData();
    const key = `account:${ACCOUNT_A}`;
    const withUnknown = new Map(records);
    withUnknown.set(key, {
      ...(records.get(key) as NonNullable<ReturnType<typeof records.get>>),
      fields: { ...records.get(key)?.fields, futureField: "x" },
    });
    const file = JSON.parse(
      JSON.stringify(buildRecordBackup(withUnknown, await backupAccountTag(USER)))
    );

    const restored = await restore(file);

    expect(restored.get(key)?.fields.futureField).toBe("x");
    expect(composeStore(PORTFOLIO_STORE, restored).portfolios).toMatchObject([
      { id: PORTFOLIO, accountIds: [ACCOUNT_A] },
    ]);
  });

  it("turns the plant fields and harvests of a v3 backup into goals and wishes", async () => {
    const { layer } = memoryDevice({ cloud: false });
    await layer.saveStore(PORTFOLIO_STORE, envelope(portfolioState(), 3));
    const current = await layer.loadRecords();
    const file = JSON.parse(
      JSON.stringify(buildRecordBackup(current, await backupAccountTag(USER)))
    ) as { schemaVersion: number; records: BackupRecord[] };
    const reached = (amount: number, day: string) => ({
      amount,
      reachedAt: `2026-${day}T00:00:00.000Z`,
    });
    // v3 파일: 목표·소원 레코드 대신 포트폴리오의 식물 필드와 수확 기록.
    file.schemaVersion = 3;
    file.records = file.records
      .filter((r) => r.type !== "goal" && r.type !== "wish")
      .map((r) =>
        r.type === "portfolio"
          ? {
              ...r,
              fields: {
                ...r.fields,
                season: 2,
                growthStage: 1,
                goalAmount: 20_000_000,
                goalHistory: [reached(15_000_000, "09-01")],
                stageGoals: [15_000_000, 20_000_000],
                stageBase: 12_000_000,
                plantKind: "tree",
                plantName: "",
                wish: "제주 여행",
                wishHistory: [{ wish: "제주 여행", at: "2026-07-01T00:00:00.000Z" }],
                fruitGoal: null,
              },
            }
          : r
      );
    file.records.push({
      type: "harvest",
      id: "99999999-9999-4999-8999-999999999999",
      parentId: null,
      sortKey: null,
      fields: {
        sourceType: "portfolio",
        sourceId: PORTFOLIO,
        sourceName: "안정형",
        season: 1,
        plantKind: "fern",
        wish: "노트북",
        plantName: "",
        wishHistory: [{ wish: "노트북", at: "2026-01-01T00:00:00.000Z" }],
        goals: [
          reached(1_000_000, "02-01"),
          reached(2_000_000, "03-01"),
          reached(3_000_000, "04-01"),
          reached(4_000_000, "05-01"),
          reached(5_000_000, "06-01"),
        ],
        harvestedAt: "2026-06-03T00:00:00.000Z",
        doneAt: "2026-06-10T00:00:00.000Z",
      },
    });

    const restored = await restore(file, current);

    const goalId = (seq: number) => deriveRecordId(goal, { parentId: PORTFOLIO, fields: { seq } });
    const [portfolio] = composeStore(PORTFOLIO_STORE, restored).portfolios as Array<{
      goals: Array<Record<string, unknown>>;
    }>;
    expect(portfolio?.goals).toEqual([
      expect.objectContaining({
        id: goalId(1),
        seq: 1,
        plantKind: "fern",
        startedAt: "2026-01-01T00:00:00.000Z",
        endedAt: "2026-06-03T00:00:00.000Z",
        stages: [
          reached(1_000_000, "02-01"),
          reached(2_000_000, "03-01"),
          reached(3_000_000, "04-01"),
          reached(4_000_000, "05-01"),
          reached(5_000_000, "06-01"),
        ],
        wishes: [
          expect.objectContaining({
            text: "노트북",
            writtenAt: "2026-01-01T00:00:00.000Z",
            doneAt: "2026-06-10T00:00:00.000Z",
          }),
        ],
      }),
      expect.objectContaining({
        id: goalId(2),
        seq: 2,
        plantKind: "tree",
        startValue: 12_000_000,
        startedAt: "2026-06-03T00:00:00.000Z",
        endedAt: null,
        stages: [reached(15_000_000, "09-01"), { amount: 20_000_000, reachedAt: null }],
        wishes: [expect.objectContaining({ text: "제주 여행", doneAt: null })],
      }),
    ]);
    expect([...restored.values()].some((r) => r.type === "harvest")).toBe(false);
  });

  it("refuses a backup from a newer app", async () => {
    const prepared = await prepareBackupImport(
      {
        format: "seedbook-backup",
        schemaVersion: SCHEMA_VERSION + 1,
        exportedAt: "2026-11-28T00:00:00.000Z",
        records: [],
      },
      { userId: USER, current: new Map(), fetchOwnIds: noOwnIds }
    );

    expect(prepared).toEqual({ ok: false, reason: "too_new" });
  });

  it("gives another account's backup new ids and keeps its links", async () => {
    const file = JSON.parse(
      JSON.stringify(buildRecordBackup(await deviceWithData(), "someone-else"))
    );

    const restored = await restore(file);

    const investments = composeStore(INVESTMENT_STORE, restored).investments as Array<{
      id: string;
    }>;
    expect(investments).toHaveLength(2);
    expect(investments.map((i) => i.id)).not.toContain(ACCOUNT_A);
    const [portfolio] = composeStore(PORTFOLIO_STORE, restored).portfolios as Array<{
      id: string;
      accountIds: string[];
    }>;
    expect(portfolio?.accountIds).toHaveLength(1);
    expect(investments.map((i) => i.id)).toContain(portfolio?.accountIds[0]);
  });

  it("turns a 2.0 backup into records through the store shape", async () => {
    const file = {
      version: "2.0",
      exportedAt: "2026-11-01T00:00:00.000Z",
      accountTag: await backupAccountTag(USER),
      ...{ investments: investmentState().investments },
      portfolios: portfolioState().portfolios,
      rebalancingSessions: [],
    };

    const restored = await restore(file);

    expect(composeStore(INVESTMENT_STORE, restored)).toEqual(investmentState());
    expect(composeStore(PORTFOLIO_STORE, restored).portfolios).toMatchObject([
      { id: PORTFOLIO, accountIds: [ACCOUNT_A] },
    ]);
  });

  it("leaves sections missing from an older backup untouched", async () => {
    const current = await deviceWithData();
    const file = {
      version: "1.0",
      exportedAt: "2026-01-01T00:00:00.000Z",
      accountTag: await backupAccountTag(USER),
      investments: [],
    };

    const restored = await restore(file, current);

    expect(composeStore(INVESTMENT_STORE, restored).investments).toEqual([]);
    expect(composeStore(PORTFOLIO_STORE, restored).portfolios).toHaveLength(1);
  });

  it("rejects a file that is not a Seedbook backup", async () => {
    const prepared = await prepareBackupImport(
      { hello: "world" },
      { userId: USER, current: new Map(), fetchOwnIds: noOwnIds }
    );

    expect(prepared).toEqual({ ok: false, reason: "invalid" });
  });
});
