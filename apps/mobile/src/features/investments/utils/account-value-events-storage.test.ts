// @vitest-environment jsdom

import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import { uuidv7 } from "@seedbook/domain";
import type { AccountValueEventPayload } from "@seedbook/domain/v1/account-value-event-record";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BaselineAccount, ValueBaseline } from "./account-value-events";
import {
  downloadValueEvents,
  readValueEvents,
  recordValueEvents,
  uploadValueEvents,
} from "./account-value-events-storage";

const A = "11111111-1111-4111-8111-111111111111";
// 2026-12-03 12:00 KST.
const NOON = new Date("2026-12-03T03:00:00.000Z");

function account(quantity: number, amount = 100): BaselineAccount {
  return {
    name: "연금",
    portfolioId: null,
    holdings: { h1: { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity } },
    cash: { c1: { label: "예수금", amount } },
  };
}

const state = (quantity: number, amount?: number): ValueBaseline => ({
  [A]: account(quantity, amount),
});

const newId = uuidv7;

const summary = async () =>
  (await readValueEvents()).map((e) => [e.kind, e.name, e.before, e.after, e.totalValue]);

function event(id: string, occurredAt: string): AccountValueEventPayload {
  return {
    id,
    accountId: A,
    portfolioId: null,
    date: occurredAt.slice(0, 10),
    occurredAt,
    kind: "cash_changed",
    market: null,
    ticker: null,
    name: "예수금",
    before: 1,
    after: 2,
    totalValue: null,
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

describe("recordValueEvents", () => {
  it("starts from the current state without events the first time", async () => {
    expect(await recordValueEvents(state(3), { now: NOON, newId })).toBe(0);
    expect(await readValueEvents()).toEqual([]);
  });

  it("piles up one event per change, never overwriting earlier ones", async () => {
    await recordValueEvents(state(3), { now: NOON, newId });
    await recordValueEvents(state(5), { now: NOON, newId });
    await recordValueEvents(state(5, 300), { now: NOON, newId });
    await recordValueEvents(state(2, 300), { now: NOON, newId });

    expect(await summary()).toEqual([
      ["quantity_changed", "삼성전자", 3, 5, null],
      ["cash_changed", "예수금", 100, 300, null],
      ["quantity_changed", "삼성전자", 5, 2, null],
    ]);
  });

  it("stamps the account total recorded for today", async () => {
    localStorage.setItem(
      "account-snapshot-storage",
      JSON.stringify({
        state: {
          snapshots: [
            {
              accountId: A,
              date: "2026-12-03",
              stockValue: 500,
              cashValue: 100,
              totalValue: 600,
              holdingCount: 1,
              missingPriceCount: 0,
              oldestPriceDate: "2026-12-03",
            },
          ],
        },
        version: 1,
      })
    );
    await recordValueEvents(state(3), { now: NOON, newId });
    await recordValueEvents(state(5), { now: NOON, newId });

    expect((await readValueEvents())[0]).toMatchObject({ date: "2026-12-03", totalValue: 600 });
  });

  it("does not turn changes made in cloud mode into device events", async () => {
    await recordValueEvents(state(3), { now: NOON, newId });
    await recordValueEvents(null, { now: NOON, newId });
    await recordValueEvents(state(9), { now: NOON, newId });

    expect(await readValueEvents()).toEqual([]);
  });
});

describe("mode switch", () => {
  it("uploads the device events in batches", async () => {
    const events = Array.from({ length: 501 }, (_, i) =>
      event(newId(), `2026-12-03T03:00:${String(i % 60).padStart(2, "0")}.000Z`)
    );
    localStorage.setItem(
      "account-value-event-storage",
      JSON.stringify({ state: { events }, version: 1 })
    );
    const fetchSpy = vi.fn(async () => json({ saved: 1 }));
    vi.stubGlobal("fetch", fetchSpy);

    await uploadValueEvents();

    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("fails the upload when the server refuses", async () => {
    localStorage.setItem(
      "account-value-event-storage",
      JSON.stringify({ state: { events: [event(newId(), NOON.toISOString())] }, version: 1 })
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({}, 500))
    );

    await expect(uploadValueEvents()).rejects.toThrow();
  });

  it("merges the server events into the device by id, in the order they happened", async () => {
    const mine = event(newId(), "2026-12-03T05:00:00.000Z");
    const shared = event(newId(), "2026-12-01T05:00:00.000Z");
    localStorage.setItem(
      "account-value-event-storage",
      JSON.stringify({ state: { events: [mine, shared] }, version: 1 })
    );
    const theirs = event(newId(), "2026-12-02T05:00:00.000Z");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ events: [theirs, shared] }))
    );

    await downloadValueEvents();

    expect((await readValueEvents()).map((e) => e.id)).toEqual([shared.id, theirs.id, mine.id]);
  });
});
