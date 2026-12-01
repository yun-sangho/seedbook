import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@server/lib/auth-server", () => ({ resolveUserId: async () => "user-1" }));

// 일봉 조회는 빈 결과를 주는 가짜 DB 로 — 이 테스트는 외부 시세 소스로 무엇이 가는지만 본다.
vi.mock("@seedbook/database", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@seedbook/database")>();
  const query: Record<string, unknown> = { limit: async () => [] };
  for (const step of ["from", "where", "orderBy"]) query[step] = () => query;
  return { ...actual, db: { select: () => query } };
});

const loadQuotes = vi.hoisted(() => vi.fn(async () => new Map()));
vi.mock("@server/lib/stock-quotes/load-quotes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@server/lib/stock-quotes/load-quotes")>()),
  loadQuotes,
}));

/** 종목 표에 있는 것: KOSPI 005930 하나. */
vi.mock("@server/stocks/stock-prices", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@server/stocks/stock-prices")>()),
  loadKnownStocks: async () => new Map([["KOSPI:005930", "stock"]]),
}));

const { POST } = await import("./route");

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/stocks/prices", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  );

describe("POST /api/stocks/prices", () => {
  beforeEach(() => loadQuotes.mockClear());

  it("asks the quote source only for stocks in the stock table", async () => {
    const response = await post({
      items: [
        { market: "KOSPI", ticker: "005930" },
        { market: "KOSPI", ticker: "999999" },
        { market: "KOSPI", ticker: "005930,000660" },
      ],
    });

    expect(response.status).toBe(200);
    expect(loadQuotes).toHaveBeenCalledWith(
      [{ market: "KOSPI", ticker: "005930" }],
      expect.any(Date)
    );
  });

  it("answers no prices without calling the source when nothing is a known stock", async () => {
    const response = await post({ items: [{ market: "KOSPI", ticker: "../../../x" }] });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ prices: [] });
    expect(loadQuotes).not.toHaveBeenCalled();
  });

  it.each([
    ["items that are not a list", { items: "005930" }],
    ["an item that is not a stock", { items: [{ market: "KOSPI", ticker: 5930 }] }],
    ["a null body", null],
  ])("answers 400 to %s", async (_, body) => {
    const response = await post(body);

    expect(response.status).toBe(400);
    expect(loadQuotes).not.toHaveBeenCalled();
  });
});
