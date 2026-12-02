import {
  ALLOCATION,
  envelope,
  GOAL,
  goalItem,
  PORTFOLIO,
  portfolioItem,
  WISH,
} from "@mobile/lib/native/device-db/testing/envelope-fixtures";
import { deriveRecordId, goal, type PulledRecord, type SyncOp } from "@seedbook/domain";
import { describe, expect, it } from "vitest";
import { createSyncEngine } from "./engine";
import { mergeLocalIntoCloud } from "./mode-switch";
import type { LocalRecord } from "./records";
import { composeStore, PORTFOLIO_STORE } from "./store-records";
import { memoryDevice } from "./testing";

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

/** 가진 레코드를 pull 로 주고 push 는 모두 받아들이는 서버 (만든 레코드는 다음 pull 부터 준다). */
function server(records: PulledRecord[]) {
  const pushed: SyncOp[] = [];
  const fetchFn = (async (url: string, init?: RequestInit) => {
    if (url.includes("/push")) {
      const { ops } = JSON.parse(String(init?.body)) as { ops: SyncOp[] };
      pushed.push(...ops);
      for (const op of ops) {
        const found = records.find((r) => r.id === op.id);
        if (found) Object.assign(found.fields, op.fields);
        else if (op.op === "create") {
          records.push({
            type: op.type,
            id: op.id,
            parentId: op.parentId ?? null,
            changeSeq: "9",
            deletedAt: null,
            sortKey: op.sortKey ?? null,
            fields: { ...op.fields },
          });
        }
      }
      return json({ results: ops.map(() => ({ status: "ok", changeSeq: "9" })) });
    }
    return json({ protocol: 2, records, cursor: "c", hasMore: false, reset: false });
  }) as unknown as typeof fetch;
  return { pushed, fetchFn };
}

/** 기기 레코드를 서버가 가진 레코드로 (같은 필드·정렬 키, `fields` 로 고친다). */
function asServer(record: LocalRecord, fields: Record<string, unknown> = {}): PulledRecord {
  return {
    type: record.type,
    id: record.id,
    parentId: record.parentId,
    changeSeq: "1",
    deletedAt: null,
    sortKey: record.sortKey,
    fields: { ...record.fields, ...fields },
  };
}

/** 이 포트폴리오(목표·소원 포함)를 저장한 기기와 그 기기 레코드. */
async function deviceWith(portfolio: Record<string, unknown>) {
  const device = memoryDevice({ cloud: false });
  await device.layer.saveStore(PORTFOLIO_STORE, envelope({ portfolios: [portfolio] }, 3));
  const records = await device.layer.loadRecords();
  const record = (type: string, id: string) => records.get(`${type}:${id}`) as LocalRecord;
  return { device, record };
}

const composedPortfolio = async (device: ReturnType<typeof memoryDevice>) => {
  const [portfolio] = composeStore(PORTFOLIO_STORE, await device.layer.loadRecords())
    .portfolios as Array<{ name: string; goals: Array<Record<string, unknown>> }>;
  return portfolio;
};

describe("mergeLocalIntoCloud", () => {
  it("sends only the local edits of a portfolio and goal the server already has", async () => {
    const { device, record } = await deviceWith(
      portfolioItem({ name: "로컬 이름", accountIds: [] })
    );
    const { pushed, fetchFn } = server([
      asServer(record("portfolio", PORTFOLIO), { name: "서버 이름" }),
      asServer(record("allocation", ALLOCATION)),
      asServer(record("goal", GOAL)),
      asServer(record("wish", WISH)),
    ]);
    const engine = createSyncEngine({ layer: device.layer, fetchFn, client: "test" });

    await mergeLocalIntoCloud(engine, device.layer);

    expect(pushed).toEqual([
      expect.objectContaining({ id: PORTFOLIO, op: "patch", fields: { name: "로컬 이름" } }),
    ]);
  });

  it("merges the same goal per field — the harvest made on this device wins its field", async () => {
    const harvestedAt = "2026-11-20T00:00:00.000Z";
    const { device, record } = await deviceWith(
      portfolioItem({ accountIds: [], goals: [goalItem({ endedAt: harvestedAt })] })
    );
    const { pushed, fetchFn } = server([
      asServer(record("portfolio", PORTFOLIO)),
      asServer(record("allocation", ALLOCATION)),
      asServer(record("goal", GOAL), { endedAt: null }),
      asServer(record("wish", WISH)),
    ]);
    const engine = createSyncEngine({ layer: device.layer, fetchFn, client: "test" });

    await mergeLocalIntoCloud(engine, device.layer);

    expect(pushed).toEqual([
      expect.objectContaining({ id: GOAL, op: "patch", fields: { endedAt: harvestedAt } }),
    ]);
    expect((await composedPortfolio(device))?.goals[0]).toMatchObject({ endedAt: harvestedAt });
  });

  it("creates the goals and wishes only this device has", async () => {
    const { device, record } = await deviceWith(portfolioItem({ accountIds: [] }));
    const { pushed, fetchFn } = server([
      asServer(record("portfolio", PORTFOLIO)),
      asServer(record("allocation", ALLOCATION)),
    ]);
    const engine = createSyncEngine({ layer: device.layer, fetchFn, client: "test" });

    await mergeLocalIntoCloud(engine, device.layer);

    expect(pushed.map((op) => [op.type, op.op])).toEqual([
      ["goal", "create"],
      ["wish", "create"],
    ]);
  });

  it("keeps a goal and wish only the server has", async () => {
    const { device, record } = await deviceWith(portfolioItem({ accountIds: [] }));
    const nextGoal = deriveRecordId(goal, { parentId: PORTFOLIO, fields: { seq: 2 } });
    const serverGoal = asServer(record("goal", GOAL), { seq: 2, plantKind: "fern" });
    const { pushed, fetchFn } = server([
      asServer(record("portfolio", PORTFOLIO)),
      asServer(record("allocation", ALLOCATION)),
      asServer(record("goal", GOAL)),
      asServer(record("wish", WISH)),
      { ...serverGoal, id: nextGoal, sortKey: "a1" },
    ]);
    const engine = createSyncEngine({ layer: device.layer, fetchFn, client: "test" });

    await mergeLocalIntoCloud(engine, device.layer);

    expect(pushed).toEqual([]);
    const portfolio = await composedPortfolio(device);
    expect(portfolio?.goals.map((g) => [g.id, g.plantKind])).toEqual([
      [GOAL, "tree"],
      [nextGoal, "fern"],
    ]);
  });

  it("keeps the drift day on this device without sending it", async () => {
    const driftSince = "2026-11-20T15:00:00.000Z";
    const { device, record } = await deviceWith(portfolioItem({ accountIds: [], driftSince }));
    const { pushed, fetchFn } = server([
      asServer(record("portfolio", PORTFOLIO), { driftSince: undefined }),
      asServer(record("allocation", ALLOCATION)),
      asServer(record("goal", GOAL), { endedAt: "2026-11-01T00:00:00.000Z" }),
      asServer(record("wish", WISH)),
    ]);
    const engine = createSyncEngine({ layer: device.layer, fetchFn, client: "test" });

    await mergeLocalIntoCloud(engine, device.layer);

    expect(pushed.some((op) => "driftSince" in (op.fields ?? {}))).toBe(false);
    expect(await composedPortfolio(device)).toMatchObject({ driftSince });
  });
  it("sends an edit made while the switch is still running", async () => {
    const { device, record } = await deviceWith(portfolioItem({ name: "이름", accountIds: [] }));
    const served = server([
      asServer(record("portfolio", PORTFOLIO)),
      asServer(record("allocation", ALLOCATION)),
      asServer(record("goal", GOAL)),
      asServer(record("wish", WISH)),
    ]);
    let pulls = 0;
    // 합친 뒤 마지막 전체 pull 을 받는 동안 사용자가 이름을 고친다 (모드는 아직 local).
    const fetchFn = (async (url: string, init?: RequestInit) => {
      if (url.includes("/pull") && ++pulls === 2) {
        await device.layer.saveStore(
          PORTFOLIO_STORE,
          envelope({ portfolios: [portfolioItem({ name: "전환 중 이름", accountIds: [] })] }, 3)
        );
      }
      return served.fetchFn(url, init);
    }) as unknown as typeof fetch;
    const engine = createSyncEngine({ layer: device.layer, fetchFn, client: "test" });

    await mergeLocalIntoCloud(engine, device.layer);

    expect(served.pushed).toContainEqual(
      expect.objectContaining({ type: "portfolio", fields: { name: "전환 중 이름" } })
    );
    expect(await composedPortfolio(device)).toMatchObject({ name: "전환 중 이름" });
  });
});
