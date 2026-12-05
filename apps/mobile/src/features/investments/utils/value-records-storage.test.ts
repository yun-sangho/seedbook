// @vitest-environment jsdom

import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import { uuidv7 } from "@seedbook/domain";
import { type AccountValueRecord, autoRecordId } from "@seedbook/domain/v1/value-record";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ValueBaseline } from "./value-record-baseline";
import {
  downloadValueRecords,
  fetchServerTotalValueRecords,
  type LocalDriftJudgement,
  type LocalValueState,
  readLocalDriftSince,
  readLocalValueRecords,
  recordLocalDrift,
  recordLocalValues,
  uploadValueRecords,
} from "./value-records-storage";

const A = "11111111-1111-4111-8111-111111111111";
const P = "33333333-3333-4333-8333-333333333333";
// 2026-12-03 12:00 KST.
const NOON = new Date("2026-12-03T03:00:00.000Z");
const newId = uuidv7;

/** ISA 계좌 (노후에 연결), 삼성전자 `quantity` 주 + 예수금 `cash`, 지금 총액 `total`. */
function state(quantity: number, total: number, cash = 100): LocalValueState {
  const baseline: ValueBaseline = {
    accounts: {
      [A]: {
        accountName: "ISA",
        portfolioId: P,
        holdings: { h1: { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity } },
        cash: { c1: { label: "예수금", amount: cash } },
      },
    },
    portfolios: {
      [P]: { name: "노후", driftMode: "absolute", driftThresholdPercent: 5, allocations: {} },
    },
    completedRebalancings: {},
  };
  return { baseline, accountTotals: new Map([[A, total]]), principal: 1_000_000 };
}

const accountLines = async () =>
  (await readLocalValueRecords()).accounts.map((r) => [r.detail.kind, r.totalValue]);

function line(id: string, occurredAt: string, totalValue = 1): AccountValueRecord {
  return {
    id,
    accountId: A,
    occurredAt,
    totalValue,
    detail: {
      kind: "cash_changed",
      name: "예수금",
      before: 1,
      after: 2,
      accountName: "ISA",
      portfolioName: null,
    },
  };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(async () => {
  localStorage.clear();
  __resetAccountForTests();
  await activateAccount("user-1");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("recordLocalValues — user actions", () => {
  it("starts from the current state without lines the first time", async () => {
    expect(await recordLocalValues(state(3, 400), { now: NOON, newId })).toBe(0);
    expect(await accountLines()).toEqual([]);
  });

  it("piles up one line per change with the total after it, never overwriting earlier ones", async () => {
    await recordLocalValues(state(3, 400), { now: NOON, newId });
    await recordLocalValues(state(5, 600), { now: NOON, newId });
    await recordLocalValues(state(5, 800, 300), { now: NOON, newId });

    expect(await accountLines()).toEqual([
      ["quantity_changed", 600],
      ["cash_changed", 800],
    ]);
  });

  it("does not turn changes made in cloud mode into device lines", async () => {
    await recordLocalValues(state(3, 400), { now: NOON, newId });
    await recordLocalValues(null, { now: NOON, newId });
    await recordLocalValues(state(9, 1000), { now: NOON, newId });

    expect(await accountLines()).toEqual([]);
  });
});

describe("recordLocalValues — the day's total line", () => {
  it("keeps one total line per day with every account's total and principal, at the value now", async () => {
    await recordLocalValues(state(3, 400), { auto: true, now: NOON, newId });
    await recordLocalValues(state(3, 450), {
      auto: true,
      now: new Date("2026-12-03T09:00:00.000Z"),
      newId,
    });

    expect((await readLocalValueRecords()).totals).toEqual([
      {
        date: "2026-12-03",
        occurredAt: "2026-12-03T09:00:00.000Z",
        totalValue: 450,
        principal: 1_000_000,
        detail: { parts: { investments: { value: 450, principal: 1_000_000 } } },
      },
    ]);
  });

  it("adds a line on another day and leaves no line for days the app was not opened", async () => {
    await recordLocalValues(state(3, 400), { auto: true, now: NOON, newId });
    await recordLocalValues(state(3, 500), {
      auto: true,
      now: new Date("2026-12-06T03:00:00.000Z"),
      newId,
    });

    expect((await readLocalValueRecords()).totals.map((r) => [r.date, r.totalValue])).toEqual([
      ["2026-12-03", 400],
      ["2026-12-06", 500],
    ]);
  });

  it("does not write a total line when only an action is recorded", async () => {
    await recordLocalValues(state(3, 400), { now: NOON, newId });
    await recordLocalValues(state(5, 600), { now: NOON, newId });

    expect((await readLocalValueRecords()).totals).toEqual([]);
  });
});

describe("recordLocalValues — the day's auto line", () => {
  it("keeps one auto line per account and portfolio for the day, at the value now", async () => {
    await recordLocalValues(state(3, 400), { auto: true, now: NOON, newId });
    await recordLocalValues(state(3, 450), {
      auto: true,
      now: new Date("2026-12-03T09:00:00.000Z"),
      newId,
    });

    const { accounts, portfolios } = await readLocalValueRecords();
    expect(accounts.map((r) => [r.id, r.totalValue, r.occurredAt])).toEqual([
      [autoRecordId(A, "2026-12-03"), 450, "2026-12-03T09:00:00.000Z"],
    ]);
    expect(portfolios.map((r) => [r.id, r.totalValue, r.detail])).toEqual([
      [autoRecordId(P, "2026-12-03"), 450, { kind: "auto", portfolioName: "노후" }],
    ]);
  });

  it("adds a new line on another day and leaves no line for days the app was not opened", async () => {
    await recordLocalValues(state(3, 400), { auto: true, now: NOON, newId });
    await recordLocalValues(state(3, 500), {
      auto: true,
      now: new Date("2026-12-06T03:00:00.000Z"),
      newId,
    });

    expect((await readLocalValueRecords()).accounts.map((r) => r.id)).toEqual([
      autoRecordId(A, "2026-12-03"),
      autoRecordId(A, "2026-12-06"),
    ]);
  });

  it("drops the portfolio's line for the day when it falls to 0원", async () => {
    await recordLocalValues(state(3, 400), { auto: true, now: NOON, newId });
    await recordLocalValues(state(0, 0, 0), { auto: true, now: NOON, newId });

    expect((await readLocalValueRecords()).portfolios).toEqual([]);
  });

  it("does not touch the auto line when only an action is recorded", async () => {
    await recordLocalValues(state(3, 400), { auto: true, now: NOON, newId });
    await recordLocalValues(state(5, 600), { now: new Date("2026-12-03T04:00:00.000Z"), newId });

    expect(await accountLines()).toEqual([
      ["auto", 400],
      ["quantity_changed", 600],
    ]);
  });
});

describe("mode switch", () => {
  const store = (records: AccountValueRecord[]) =>
    localStorage.setItem(
      "account-value-records-storage",
      JSON.stringify({ state: { records }, version: 1 })
    );

  it("uploads the device lines in batches", async () => {
    store(Array.from({ length: 501 }, () => line(newId(), NOON.toISOString())));
    const fetchSpy = vi.fn(async () => json({ saved: 1 }));
    vi.stubGlobal("fetch", fetchSpy);

    await uploadValueRecords();

    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("fails the upload when the server refuses", async () => {
    store([line(newId(), NOON.toISOString())]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({}, 500))
    );

    await expect(uploadValueRecords()).rejects.toThrow();
  });

  it("merges the server lines into the device by id (the device wins), in time order", async () => {
    const shared = line(newId(), "2026-12-01T05:00:00.000Z", 1);
    const mine = line(newId(), "2026-12-03T05:00:00.000Z");
    store([shared, mine]);
    const theirs = line(newId(), "2026-12-02T05:00:00.000Z");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ accounts: [theirs, { ...shared, totalValue: 9 }], portfolios: [] }))
    );

    await downloadValueRecords();

    expect((await readLocalValueRecords()).accounts.map((r) => [r.id, r.totalValue])).toEqual([
      [shared.id, 1],
      [theirs.id, 1],
      [mine.id, 1],
    ]);
  });

  it("asks the server for one month of total lines only", async () => {
    const total = {
      date: "2026-12-02",
      occurredAt: "2026-12-02T14:59:00.000Z",
      totalValue: 700,
      principal: 500,
      detail: { parts: { investments: { value: 700, principal: 500 } } },
    };
    const fetchSpy = vi.fn(async (_url: string) => json({ totals: [total] }));
    vi.stubGlobal("fetch", fetchSpy);

    expect(await fetchServerTotalValueRecords({ view: "month", month: "2026-12" })).toEqual([
      total,
    ]);
    expect(fetchSpy.mock.calls[0]![0]).toBe(
      "/api/value-records?only=totals&view=month&month=2026-12"
    );
  });
});

describe("recordLocalDrift", () => {
  function judged(partial: Partial<LocalDriftJudgement> = {}): Map<string, LocalDriftJudgement> {
    return new Map([
      [
        P,
        {
          state: "needs-rebalancing",
          pricesComplete: true,
          closing: false,
          name: "노후",
          totalValue: 1_000,
          legacyDriftSince: null,
          ...partial,
        },
      ],
    ]);
  }
  const driftLines = async () =>
    (await readLocalValueRecords()).portfolios.map((r) => [r.detail.kind, r.occurredAt]);
  const at = (hour: number) => new Date(`2026-12-03T${String(hour).padStart(2, "0")}:00:00+09:00`);

  it("writes one start line however many times the drift is judged", async () => {
    await recordLocalDrift(judged(), { now: at(10) });
    await recordLocalDrift(judged(), { now: at(11) });
    await recordLocalDrift(judged({ closing: true }), { now: at(16) });

    expect(await driftLines()).toEqual([["drift_started", at(10).toISOString()]]);
    expect(await readLocalDriftSince()).toEqual(new Map([[P, "2026-12-03"]]));
  });

  it("does not end the drift on an intraday price, only on a closing one", async () => {
    await recordLocalDrift(judged(), { now: at(10) });
    await recordLocalDrift(judged({ state: "ok" }), { now: at(11) });
    expect(await readLocalDriftSince()).toEqual(new Map([[P, "2026-12-03"]]));

    await recordLocalDrift(judged({ state: "ok", closing: true }), { now: at(16) });
    expect((await driftLines()).map(([kind]) => kind)).toEqual(["drift_started", "drift_ended"]);
    expect(await readLocalDriftSince()).toEqual(new Map());
  });

  it("writes nothing until every price has come", async () => {
    await recordLocalDrift(judged({ pricesComplete: false }), { now: at(10) });

    expect(await driftLines()).toEqual([]);
  });

  it("carries the drift start the device kept before, once", async () => {
    const legacy = "2026-11-20T15:00:00.000Z";
    await recordLocalDrift(judged({ legacyDriftSince: legacy }), { now: at(10) });
    await recordLocalDrift(judged({ legacyDriftSince: legacy }), { now: at(11) });

    expect(await driftLines()).toEqual([["drift_started", legacy]]);
    expect(await readLocalDriftSince()).toEqual(new Map([[P, "2026-11-21"]]));
  });
});
