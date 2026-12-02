import type { PulledRecord, SyncOpResult } from "@seedbook/domain";
import { describe, expect, it } from "vitest";
import { applyChangesToMap } from "./changes";
import type { LocalRecord, RecordMap } from "./records";
import {
  applyPulled,
  applyPushResults,
  blockedCount,
  blockSent,
  emptySyncState,
  nextPushBatch,
  recordLocalChanges,
  type SyncState,
  unblockOutbox,
} from "./sync-state";

const ACCOUNT = "11111111-1111-4111-8111-111111111111";
const HOLDING = "33333333-3333-4333-8333-333333333333";
const NOW = "2026-11-28T00:00:00.000Z";

const accountRecord = (fields: Record<string, unknown> = {}): LocalRecord => ({
  type: "account",
  id: ACCOUNT,
  parentId: null,
  sortKey: "a0",
  fields: {
    accountName: "연금",
    accountKind: "pension",
    principal: 1_000_000,
    color: "#00aa00",
    portfolioId: null,
    ...fields,
  },
});

const holdingRecord = (fields: Record<string, unknown> = {}): LocalRecord => ({
  type: "holding",
  id: HOLDING,
  parentId: ACCOUNT,
  sortKey: "a0",
  fields: {
    market: "KR",
    ticker: "005930",
    name: "삼성전자",
    quantity: 10,
    ...fields,
  },
});

const mapOf = (...records: LocalRecord[]): RecordMap =>
  new Map(records.map((r) => [`${r.type}:${r.id}`, r]));

/** 서버가 이미 아는 레코드 (섀도가 있다). */
function synced(...records: LocalRecord[]): SyncState {
  const state = emptySyncState(NOW);
  for (const r of records) {
    state.shadow[`${r.type}:${r.id}`] = {
      parentId: r.parentId,
      changeSeq: "1",
      sortKey: r.sortKey,
      fields: { ...r.fields },
    };
  }
  return state;
}

const pulled = (record: LocalRecord, extra: Partial<PulledRecord> = {}): PulledRecord => ({
  type: record.type,
  id: record.id,
  parentId: record.parentId,
  changeSeq: "10",
  deletedAt: null,
  sortKey: record.sortKey,
  fields: record.fields,
  ...extra,
});

describe("recordLocalChanges", () => {
  it("creates a record the server has never seen with all its fields", () => {
    const state = recordLocalChanges(emptySyncState(NOW), new Map(), mapOf(accountRecord()));

    expect(state.outbox[`account:${ACCOUNT}`]).toMatchObject({
      op: "create",
      fields: accountRecord().fields,
    });
    expect(state.outbox[`account:${ACCOUNT}`]?.sortKey).toBeUndefined();
  });

  it("patches only the changed field of a record the server knows", () => {
    const before = mapOf(holdingRecord());
    const state = recordLocalChanges(
      synced(holdingRecord()),
      before,
      mapOf(holdingRecord({ quantity: 12 }))
    );

    expect(state.outbox[`holding:${HOLDING}`]).toMatchObject({
      op: "patch",
      fields: { quantity: 12 },
    });
    expect(state.outbox[`holding:${HOLDING}`]?.sortKey).toBeUndefined();
  });

  it("merges later edits into the waiting patch", () => {
    let state = recordLocalChanges(
      synced(holdingRecord()),
      mapOf(holdingRecord()),
      mapOf(holdingRecord({ quantity: 12 }))
    );
    state = recordLocalChanges(
      state,
      mapOf(holdingRecord({ quantity: 12 })),
      mapOf(holdingRecord({ quantity: 12, name: "삼성전자우" }))
    );

    expect(state.outbox[`holding:${HOLDING}`]?.fields).toEqual({
      quantity: 12,
      name: "삼성전자우",
    });
  });

  it("replaces a waiting patch with a delete", () => {
    let state = recordLocalChanges(
      synced(holdingRecord()),
      mapOf(holdingRecord()),
      mapOf(holdingRecord({ quantity: 12 }))
    );
    state = recordLocalChanges(state, mapOf(holdingRecord({ quantity: 12 })), new Map());

    expect(state.outbox[`holding:${HOLDING}`]).toMatchObject({ op: "delete", fields: {} });
  });

  it("forgets a record that is deleted before it was ever sent", () => {
    let state = recordLocalChanges(emptySyncState(NOW), new Map(), mapOf(holdingRecord()));
    state = recordLocalChanges(state, mapOf(holdingRecord()), new Map());

    expect(state.outbox).toEqual({});
  });

  it("never puts fields the app does not know into a patch", () => {
    const state = recordLocalChanges(
      synced(holdingRecord({ avgPrice: 1 })),
      mapOf(holdingRecord({ avgPrice: 1 })),
      mapOf(holdingRecord({ avgPrice: 2, quantity: 5 }))
    );

    expect(state.outbox[`holding:${HOLDING}`]?.fields).toEqual({ quantity: 5 });
  });
});

describe("nextPushBatch", () => {
  it("sends parents before children", () => {
    let state = recordLocalChanges(emptySyncState(NOW), new Map(), mapOf(holdingRecord()));
    state = recordLocalChanges(
      state,
      mapOf(holdingRecord()),
      mapOf(holdingRecord(), accountRecord())
    );

    expect(nextPushBatch(state).map((s) => s.op.type)).toEqual(["account", "holding"]);
    expect(nextPushBatch(state)[1]?.op).toMatchObject({ op: "create", parentId: ACCOUNT });
  });

  it("sends at most 200 ops at a time", () => {
    const records = Array.from({ length: 250 }, (_, i) => ({
      ...holdingRecord(),
      id: `33333333-3333-4333-8333-${String(i).padStart(12, "0")}`,
    }));
    const state = recordLocalChanges(emptySyncState(NOW), new Map(), mapOf(...records));

    expect(nextPushBatch(state)).toHaveLength(200);
  });
});

describe("applyPushResults", () => {
  const editedHolding = () => {
    const state = recordLocalChanges(
      synced(holdingRecord()),
      mapOf(holdingRecord()),
      mapOf(holdingRecord({ quantity: 12 }))
    );
    return { state, sent: nextPushBatch(state) };
  };

  it("moves an accepted patch into the shadow", () => {
    const { state, sent } = editedHolding();
    const result = applyPushResults(
      state,
      sent,
      [{ status: "ok", changeSeq: "5" }],
      mapOf(holdingRecord({ quantity: 12 }))
    );

    expect(result.state.outbox).toEqual({});
    expect(result.state.shadow[`holding:${HOLDING}`]).toMatchObject({
      changeSeq: "5",
      fields: { quantity: 12, ticker: "005930" },
    });
  });

  it("keeps a change made while the request was in flight", () => {
    const { state, sent } = editedHolding();
    const later = recordLocalChanges(
      state,
      mapOf(holdingRecord({ quantity: 12 })),
      mapOf(holdingRecord({ quantity: 13 }))
    );
    const result = applyPushResults(
      later,
      sent,
      [{ status: "ok", changeSeq: "5" }],
      mapOf(holdingRecord({ quantity: 13 }))
    );

    expect(result.state.outbox[`holding:${HOLDING}`]?.fields).toEqual({ quantity: 13 });
  });

  it("quarantines a rejected field and puts the server value back", () => {
    const { state, sent } = editedHolding();
    const result = applyPushResults(
      state,
      sent,
      [
        {
          status: "partial",
          changeSeq: "1",
          rejected: [{ field: "quantity", code: "min" }],
        },
      ],
      mapOf(holdingRecord({ quantity: 12 }))
    );

    expect(result.quarantine).toEqual([
      { type: "holding", id: HOLDING, field: "quantity", code: "min", value: 12 },
    ]);
    expect(result.changes).toEqual([
      expect.objectContaining({ op: "put", id: HOLDING, fields: { quantity: 10 } }),
    ]);
    expect(result.state.outbox).toEqual({});
  });

  it("deletes the record and its children when another device deleted it", () => {
    let state = synced(accountRecord(), holdingRecord());
    state = recordLocalChanges(
      state,
      mapOf(accountRecord(), holdingRecord()),
      mapOf(accountRecord({ accountName: "연금 계좌" }), holdingRecord())
    );
    const result = applyPushResults(
      state,
      nextPushBatch(state),
      [{ status: "rejected", code: "deleted" }],
      mapOf(accountRecord({ accountName: "연금 계좌" }), holdingRecord())
    );

    expect(result.changes).toEqual([
      { op: "delete", type: "account", id: ACCOUNT },
      { op: "delete", type: "holding", id: HOLDING },
    ]);
    expect(result.quarantine).toEqual([]);
    expect(result.state.shadow).toEqual({});
  });

  it("creates the record again when the server does not have it", () => {
    const { state, sent } = editedHolding();
    const result = applyPushResults(
      state,
      sent,
      [{ status: "rejected", code: "not_found" }],
      mapOf(holdingRecord({ quantity: 12 }))
    );

    expect(result.state.outbox[`holding:${HOLDING}`]).toMatchObject({
      op: "create",
      fields: holdingRecord({ quantity: 12 }).fields,
    });
  });

  it("quarantines a whole rejected op without deleting the local record", () => {
    const state = recordLocalChanges(emptySyncState(NOW), new Map(), mapOf(holdingRecord()));
    const results: SyncOpResult[] = [{ status: "rejected", code: "parent_missing" }];
    const result = applyPushResults(state, nextPushBatch(state), results, mapOf(holdingRecord()));

    expect(result.quarantine).toEqual([
      expect.objectContaining({ id: HOLDING, field: "*", code: "parent_missing" }),
    ]);
    expect(result.changes).toEqual([]);
    expect(result.state.outbox).toEqual({});
  });
});

describe("applyPulled", () => {
  it("takes the server record when nothing is waiting to be sent", () => {
    const local = mapOf(holdingRecord());
    const server = holdingRecord({ quantity: 20, avgPrice: 70_000 });
    const result = applyPulled(synced(holdingRecord()), [pulled(server)], local, {
      full: false,
      cursor: "c1",
    });

    expect(applyChangesToMap(local, result.changes).get(`holding:${HOLDING}`)?.fields).toEqual(
      server.fields
    );
    expect(result.state.cursor).toBe("c1");
    expect(result.state.shadow[`holding:${HOLDING}`]?.fields).toEqual(server.fields);
  });

  it("keeps a waiting local edit on top of another field the server changed", () => {
    const state = recordLocalChanges(
      synced(holdingRecord()),
      mapOf(holdingRecord()),
      mapOf(holdingRecord({ quantity: 12 }))
    );
    const local = mapOf(holdingRecord({ quantity: 12 }));
    const result = applyPulled(state, [pulled(holdingRecord({ name: "다른 기기" }))], local, {
      full: false,
      cursor: "c1",
    });

    expect(
      applyChangesToMap(local, result.changes).get(`holding:${HOLDING}`)?.fields
    ).toMatchObject({ quantity: 12, name: "다른 기기" });
    expect(result.state.outbox[`holding:${HOLDING}`]?.fields).toEqual({ quantity: 12 });
  });

  it("lets a deletion win over a waiting local edit", () => {
    const state = recordLocalChanges(
      synced(holdingRecord()),
      mapOf(holdingRecord()),
      mapOf(holdingRecord({ quantity: 12 }))
    );
    const result = applyPulled(
      state,
      [pulled(holdingRecord(), { deletedAt: NOW })],
      mapOf(holdingRecord({ quantity: 12 })),
      { full: false, cursor: "c1" }
    );

    expect(result.changes).toEqual([{ op: "delete", type: "holding", id: HOLDING }]);
    expect(result.state.outbox).toEqual({});
  });

  it("on a full pull, keeps records the server did not send and creates them on the server again", () => {
    // 서버 DB 를 옛 시점으로 복원했다 — 기기가 아는 종목이 서버에 없다 (그 종목의 유일한 사본).
    const other = { ...holdingRecord(), id: "33333333-3333-4333-8333-00000000000f" };
    const result = applyPulled(
      synced(accountRecord(), holdingRecord()),
      [pulled(accountRecord())],
      mapOf(accountRecord(), holdingRecord(), other),
      { full: true, cursor: "c1" }
    );

    expect(result.changes.filter((c) => c.op === "delete")).toEqual([]);
    expect(result.state.outbox[`holding:${HOLDING}`]).toMatchObject({
      op: "create",
      fields: holdingRecord().fields,
    });
    expect(result.state.outbox[`holding:${other.id}`]).toMatchObject({ op: "create" });
  });

  it("on a full pull, turns a waiting patch of a record the server lost into a create", () => {
    const state = recordLocalChanges(
      synced(holdingRecord()),
      mapOf(holdingRecord()),
      mapOf(holdingRecord({ quantity: 12 }))
    );
    const result = applyPulled(state, [], mapOf(holdingRecord({ quantity: 12 })), {
      full: true,
      cursor: "c1",
    });

    expect(result.state.outbox[`holding:${HOLDING}`]).toMatchObject({
      op: "create",
      fields: holdingRecord({ quantity: 12 }).fields,
    });
  });

  it("on a full pull, keeps a device value newer than the restored server value and sends it again", () => {
    const state = synced(holdingRecord({ quantity: 12 }));
    // 기기는 번호 20 의 값을 받았는데 서버는 번호 10 의 옛 값을 준다.
    (state.shadow[`holding:${HOLDING}`] as { changeSeq: string }).changeSeq = "20";
    const local = mapOf(holdingRecord({ quantity: 12 }));

    const result = applyPulled(state, [pulled(holdingRecord(), { changeSeq: "10" })], local, {
      full: true,
      cursor: "c1",
    });

    expect(applyChangesToMap(local, result.changes).get(`holding:${HOLDING}`)?.fields).toEqual(
      holdingRecord({ quantity: 12 }).fields
    );
    expect(result.state.outbox[`holding:${HOLDING}`]).toMatchObject({
      op: "patch",
      fields: { quantity: 12 },
    });
  });

  it("on a full pull, takes a server value newer than what the device knew", () => {
    const local = mapOf(holdingRecord());
    const result = applyPulled(
      synced(holdingRecord()),
      [pulled(holdingRecord({ quantity: 20 }), { changeSeq: "10" })],
      local,
      { full: true, cursor: "c1" }
    );

    expect(applyChangesToMap(local, result.changes).get(`holding:${HOLDING}`)?.fields).toEqual(
      holdingRecord({ quantity: 20 }).fields
    );
    expect(result.state.outbox).toEqual({});
  });

  it("rebuilds the outbox from fields that differ from the server when the sync state was lost", () => {
    const state: SyncState = { ...emptySyncState(NOW), recover: true };
    const local = mapOf(holdingRecord({ quantity: 12 }));

    const result = applyPulled(state, [pulled(holdingRecord())], local, {
      full: true,
      cursor: "c1",
    });

    expect(applyChangesToMap(local, result.changes).get(`holding:${HOLDING}`)?.fields).toEqual(
      holdingRecord({ quantity: 12 }).fields
    );
    expect(result.state.outbox[`holding:${HOLDING}`]).toMatchObject({
      op: "patch",
      fields: { quantity: 12 },
    });
    expect(result.state.recover).toBeUndefined();
  });
});

describe("blocked ops", () => {
  const ids = Array.from(
    { length: 3 },
    (_, i) => `33333333-3333-4333-8333-${String(i).padStart(12, "0")}`
  );
  const holdings = () => ids.map((id) => ({ ...holdingRecord(), id }));

  it("sets aside an op the server will not take and sends the rest", () => {
    const state = recordLocalChanges(emptySyncState(NOW), new Map(), mapOf(...holdings()));
    const [first] = nextPushBatch(state, 1);

    const blocked = blockSent(state, first ? [first] : []);

    expect(Object.keys(blocked.outbox)).toHaveLength(3);
    expect(nextPushBatch(blocked).map((s) => s.op.id)).toEqual(ids.slice(1));
    expect(blockedCount(blocked)).toBe(1);
  });

  it("sends a set-aside op again once the record is edited", () => {
    const before = mapOf(...holdings());
    let state = recordLocalChanges(emptySyncState(NOW), new Map(), before);
    state = blockSent(state, nextPushBatch(state, 1));
    const edited = holdings().map((h, i) =>
      i === 0 ? { ...h, fields: { ...h.fields, name: "고침" } } : h
    );

    state = recordLocalChanges(state, before, mapOf(...edited));

    expect(nextPushBatch(state)).toHaveLength(3);
  });

  it("sends set-aside ops again after unblocking", () => {
    let state = recordLocalChanges(emptySyncState(NOW), new Map(), mapOf(...holdings()));
    state = blockSent(state, nextPushBatch(state));

    expect(nextPushBatch(state)).toEqual([]);
    expect(nextPushBatch(unblockOutbox(state))).toHaveLength(3);
  });

  it("skips an op too big to send alone instead of blocking the whole outbox", () => {
    const [small, , big] = holdings();
    const huge = {
      ...(big as LocalRecord),
      fields: { ...big?.fields, name: "가".repeat(400_000) },
    };
    const state = recordLocalChanges(
      emptySyncState(NOW),
      new Map(),
      mapOf(small as LocalRecord, huge)
    );

    expect(nextPushBatch(state).map((s) => s.op.id)).toEqual([small?.id]);
    expect(blockedCount(state)).toBe(1);
    expect(Object.keys(state.outbox)).toHaveLength(2);
  });
});
