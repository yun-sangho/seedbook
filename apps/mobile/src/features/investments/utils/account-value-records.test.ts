// @vitest-environment jsdom
import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { latestFirst, readValueRecords } from "./account-value-records";

const A = "11111111-1111-4111-8111-111111111111";

const line = (id: string, occurredAt: string) => ({
  id,
  accountId: A,
  occurredAt,
  totalValue: 1,
  detail: { kind: "auto", accountName: "ISA", portfolioName: null },
});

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

describe("readValueRecords", () => {
  it("reads the device lines in local mode", async () => {
    localStorage.setItem(
      "account-value-records-storage",
      JSON.stringify({
        state: {
          records: [line("0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b", "2026-11-24T00:00:00.000Z")],
        },
        version: 1,
      })
    );
    vi.stubGlobal("fetch", vi.fn());

    expect((await readValueRecords("local")).accounts).toHaveLength(1);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reads the server lines in cloud mode", async () => {
    const fetchMock = vi.fn(async (_url: string) =>
      json({
        accounts: [line("0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b", "2026-11-24T00:00:00.000Z")],
        portfolios: [],
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    expect((await readValueRecords("cloud")).accounts).toHaveLength(1);
    expect(fetchMock.mock.calls[0]![0]).toMatch(/\/api\/value-records$/);
  });

  it("fails when the server refuses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({}, 500))
    );

    await expect(readValueRecords("cloud")).rejects.toThrow("500");
  });
});
