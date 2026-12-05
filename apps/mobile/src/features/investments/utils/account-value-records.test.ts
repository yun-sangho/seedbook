// @vitest-environment jsdom
import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { latestFirst, readValueRecordSlice, usePagedValueRecords } from "./account-value-records";

const A = "11111111-1111-4111-8111-111111111111";
const B = "33333333-3333-4333-8333-333333333333";
const P = "22222222-2222-4222-8222-222222222222";

const line = (id: string, occurredAt: string, accountId = A) => ({
  id,
  accountId,
  occurredAt,
  totalValue: 1,
  detail: { kind: "auto", accountName: "ISA", portfolioName: null },
});

const id = (n: number) => `0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a${String(n).padStart(2, "0")}`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function storeLocal(records: unknown[]) {
  localStorage.setItem(
    "account-value-records-storage",
    JSON.stringify({ state: { records }, version: 1 })
  );
}

beforeEach(async () => {
  localStorage.clear();
  __resetAccountForTests();
  await activateAccount("user-1");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("latestFirst", () => {
  it("puts the latest line first", () => {
    expect(
      latestFirst([
        { id: "a", occurredAt: "2026-11-26T00:00:00.000Z" },
        { id: "b", occurredAt: "2026-11-28T00:00:00.000Z" },
        { id: "c", occurredAt: "2026-11-27T00:00:00.000Z" },
      ]).map((r) => r.id)
    ).toEqual(["b", "c", "a"]);
  });
});

describe("readValueRecordSlice — local", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    storeLocal([
      line(id(1), "2026-11-24T00:00:00.000Z"),
      line(id(2), "2026-11-25T00:00:00.000Z"),
      line(id(3), "2026-11-26T00:00:00.000Z"),
      line(id(4), "2026-11-27T00:00:00.000Z", B),
    ]);
  });

  it("reads the asked account's device lines for the monthly view without the server", async () => {
    const { records } = await readValueRecordSlice(
      { only: "accounts", id: A },
      { subjectId: A, view: "monthly" },
      "local"
    );

    expect(records.map((r) => r.id)).toEqual([id(1), id(2), id(3)]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("pages the device lines latest first after the cursor", async () => {
    const subject = { only: "accounts", id: A } as const;
    const first = await readValueRecordSlice(
      subject,
      { subjectId: A, view: "page", before: null, limit: 2 },
      "local"
    );
    const last = first.records.at(-1)!;
    const second = await readValueRecordSlice(
      subject,
      { subjectId: A, view: "page", before: last, limit: 2 },
      "local"
    );

    expect(first.records.map((r) => r.id)).toEqual([id(3), id(2)]);
    expect(first.hasMore).toBe(true);
    expect(second.records.map((r) => r.id)).toEqual([id(1)]);
    expect(second.hasMore).toBe(false);
  });
});

describe("readValueRecordSlice — cloud", () => {
  it("asks the server for only the asked account's monthly lines", async () => {
    const fetchMock = vi.fn(async (_url: string) =>
      json({ accounts: [line(id(1), "2026-11-24T00:00:00.000Z")] })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { records } = await readValueRecordSlice(
      { only: "accounts", id: A },
      { subjectId: A, view: "monthly" },
      "cloud"
    );

    expect(records).toHaveLength(1);
    const url = new URL(fetchMock.mock.calls[0]![0], "http://x");
    expect(url.pathname).toBe("/api/value-records");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      only: "accounts",
      accountId: A,
      view: "monthly",
    });
  });

  it("asks for a portfolio's page after the cursor and reads whether more follow", async () => {
    const fetchMock = vi.fn(async (_url: string) => json({ portfolios: [], hasMore: true }));
    vi.stubGlobal("fetch", fetchMock);

    const page = await readValueRecordSlice(
      { only: "portfolios", id: P },
      {
        subjectId: P,
        view: "page",
        before: { occurredAt: "2026-11-24T00:00:00.000Z", id: id(1) },
        limit: 30,
      },
      "cloud"
    );

    expect(page.hasMore).toBe(true);
    const url = new URL(fetchMock.mock.calls[0]![0], "http://x");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      only: "portfolios",
      portfolioId: P,
      limit: "30",
      before: `2026-11-24T00:00:00.000Z_${id(1)}`,
    });
  });

  it("fails when the server refuses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({}, 500))
    );

    await expect(
      readValueRecordSlice(
        { only: "accounts", id: null },
        { subjectId: null, view: "monthly" },
        "cloud"
      )
    ).rejects.toThrow("500");
  });
});

describe("usePagedValueRecords", () => {
  // local 모드 (기본) — 기기 기록 35줄을 30줄씩.
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    storeLocal(
      Array.from({ length: 35 }, (_, i) =>
        line(id(i), new Date(Date.UTC(2026, 10, 1, i)).toISOString())
      )
    );
  });

  const subject = { only: "accounts", id: A } as const;

  it("reads nothing until the all view is shown", async () => {
    const { result } = renderHook(() => usePagedValueRecords(subject, false));

    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(result.current.status).toBe("loading");
  });

  it("reads the latest page first and adds the next page on loadMore", async () => {
    const { result } = renderHook(() => usePagedValueRecords(subject, true));

    await waitFor(() => expect(result.current.status).toBe("ready"));
    const first = result.current;
    if (first.status !== "ready") throw new Error("not ready");
    expect(first.records).toHaveLength(30);
    expect(first.records[0]!.id).toBe(id(34));
    expect(first.hasMore).toBe(true);

    act(() => result.current.loadMore());
    await waitFor(() => {
      const s = result.current;
      expect(s.status === "ready" && s.records.length).toBe(35);
    });
    const second = result.current;
    expect(second.status === "ready" && second.hasMore).toBe(false);
    expect(second.status === "ready" && second.records.at(-1)!.id).toBe(id(0));
  });
});
