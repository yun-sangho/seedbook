import {
  ACCOUNT_A,
  envelope,
  investmentState,
  PORTFOLIO,
  portfolioState,
  SESSION,
  TASK,
} from "@mobile/lib/native/device-db/testing/envelope-fixtures";
import { buildRecordBackup, MIN_BACKUP_SCHEMA } from "@mobile/lib/sync/v2/backup";
import { applyChangesToMap } from "@mobile/lib/sync/v2/changes";
import type { RecordMap } from "@mobile/lib/sync/v2/records";
import { composeStore, INVESTMENT_STORE, PORTFOLIO_STORE } from "@mobile/lib/sync/v2/store-records";
import { memoryDevice } from "@mobile/lib/sync/v2/testing";
import { SCHEMA_VERSION } from "@seedbook/domain";
import { backupAccountTag } from "@seedbook/domain/backup-ids";
import { describe, expect, it } from "vitest";
import { planBackupImport, prepareBackupImport } from "./restore-backup";

const USER = "user-1";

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
    storageMode: "local",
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

  it("refuses a backup from a newer app", async () => {
    const prepared = await prepareBackupImport(
      {
        format: "seedbook-backup",
        schemaVersion: SCHEMA_VERSION + 1,
        exportedAt: "2026-11-28T00:00:00.000Z",
        records: [],
      },
      { userId: USER, current: new Map(), storageMode: "local" }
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

  it("restores a v6 backup without its old rebalancing records (v7 rebuilt them)", async () => {
    const file = JSON.parse(
      JSON.stringify(buildRecordBackup(await deviceWithData(), await backupAccountTag(USER)))
    );
    file.schemaVersion = 6;
    file.records.push(
      { type: "rebalancing", id: SESSION, parentId: null, sortKey: "a0", fields: {} },
      { type: "rebalancingTask", id: TASK, parentId: SESSION, sortKey: "a0", fields: {} }
    );

    const restored = await restore(file);

    expect([...restored.keys()].filter((k) => k.startsWith("rebalancing"))).toEqual([]);
    expect(restored.has(`account:${ACCOUNT_A}`)).toBe(true);
  });

  it("rejects a record backup older than the first .seedbook version", async () => {
    const file = JSON.parse(
      JSON.stringify(buildRecordBackup(await deviceWithData(), await backupAccountTag(USER)))
    );
    file.schemaVersion = MIN_BACKUP_SCHEMA - 1;

    const prepared = await prepareBackupImport(file, {
      userId: USER,
      current: new Map(),
      storageMode: "local",
    });

    expect(prepared).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects an old store-shaped 2.0 backup", async () => {
    const prepared = await prepareBackupImport(
      {
        version: "2.0",
        exportedAt: "2026-11-01T00:00:00.000Z",
        accountTag: await backupAccountTag(USER),
        investments: investmentState().investments,
        portfolios: portfolioState().portfolios,
        rebalancingSessions: [],
      },
      { userId: USER, current: new Map(), storageMode: "local" }
    );

    expect(prepared).toEqual({ ok: false, reason: "invalid" });
  });

  it("rejects a file that is not a Seedbook backup", async () => {
    const prepared = await prepareBackupImport(
      { hello: "world" },
      { userId: USER, current: new Map(), storageMode: "local" }
    );

    expect(prepared).toEqual({ ok: false, reason: "invalid" });
  });

  it("does not start while the data is saved in the cloud", async () => {
    const file = JSON.parse(
      JSON.stringify(buildRecordBackup(await deviceWithData(), await backupAccountTag(USER)))
    );

    const prepared = await prepareBackupImport(file, {
      userId: USER,
      current: new Map(),
      storageMode: "cloud",
    });

    expect(prepared).toEqual({ ok: false, reason: "cloud_mode" });
  });
});
