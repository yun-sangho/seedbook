// @vitest-environment node

import {
  fetchAllStockPrices,
  fetchAllStocks,
  fetchStockDailyPrice,
  type StockRef,
} from "@seedbook/database/crawler/naver";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * fetch 를 URL 패턴으로 분기 mocking 한다. 내부 rate-limit sleep (200ms) 과
 * http.ts 의 backoff 때문에 fake timer 조합 필요.
 */

interface NaverListBody {
  totalCount: number;
  stocks: Array<{ itemCode: string; stockName: string; stockEndType?: string }>;
}

function makeFetchMock(
  respond: (url: string, init?: RequestInit) => Response | Promise<Response> | Error
) {
  return vi.fn(async (url: string | URL, init?: RequestInit) => {
    const urlStr = typeof url === "string" ? url : url.toString();
    const r = await respond(urlStr, init);
    if (r instanceof Error) throw r;
    return r;
  });
}

function jsonBody(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function buildListBody(market: "KOSPI" | "KOSDAQ", count: number): NaverListBody {
  return {
    totalCount: count,
    stocks: Array.from({ length: count }, (_, i) => ({
      itemCode: `${market === "KOSPI" ? "0" : "1"}${String(i).padStart(5, "0")}`,
      stockName: `${market}-stock-${i}`,
    })),
  };
}

describe("fetchAllStocks", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("KOSPI + KOSDAQ 모두 성공: 합쳐서 정확한 개수 반환", async () => {
    const fetchMock = makeFetchMock((url) => {
      if (url.includes("KOSPI")) return jsonBody(buildListBody("KOSPI", 3));
      if (url.includes("KOSDAQ")) return jsonBody(buildListBody("KOSDAQ", 2));
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const promise = fetchAllStocks();
    await vi.runAllTimersAsync();
    const stocks = await promise;

    expect(stocks).toHaveLength(5);
    expect(stocks.filter((s) => s.market === "KOSPI")).toHaveLength(3);
    expect(stocks.filter((s) => s.market === "KOSDAQ")).toHaveLength(2);
  });

  // 시가총액 순 페이지라 조회 중 순위가 바뀌면 같은 종목이 두 페이지에 걸쳐 온다. 그대로 넘기면 upsert 한 배치에
  // 같은 키가 두 번 들어가 "ON CONFLICT DO UPDATE command cannot affect row a second time" 으로 실패한다.
  it("페이지 경계에서 두 번 온 종목은 한 번만 반환", async () => {
    const page1 = { ...buildListBody("KOSPI", 100), totalCount: 101 };
    const repeated = page1.stocks[99];
    if (!repeated) throw new Error("fixture");
    const page2 = {
      totalCount: 101,
      stocks: [repeated, { itemCode: "099999", stockName: "KOSPI-last" }],
    };
    const fetchMock = makeFetchMock((url) => {
      if (url.includes("KOSPI") && url.includes("page=1&")) return jsonBody(page1);
      if (url.includes("KOSPI") && url.includes("page=2&")) return jsonBody(page2);
      if (url.includes("KOSDAQ")) return jsonBody(buildListBody("KOSDAQ", 2));
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const promise = fetchAllStocks();
    await vi.runAllTimersAsync();
    const stocks = await promise;

    const kospiTickers = stocks.filter((s) => s.market === "KOSPI").map((s) => s.ticker);
    expect(kospiTickers).toHaveLength(101);
    expect(new Set(kospiTickers).size).toBe(101);
  });

  it("종목 종류(stockEndType)를 securityType 으로 옮긴다 — 호가 단위가 종류마다 다르다", async () => {
    const fetchMock = makeFetchMock((url) => {
      if (url.includes("KOSPI"))
        return jsonBody({
          totalCount: 2,
          stocks: [
            { itemCode: "069500", stockName: "KODEX 200", stockEndType: "etf" },
            { itemCode: "005930", stockName: "삼성전자", stockEndType: "stock" },
          ],
        });
      if (url.includes("KOSDAQ"))
        return jsonBody({ totalCount: 1, stocks: [{ itemCode: "100000", stockName: "x" }] });
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const promise = fetchAllStocks();
    await vi.runAllTimersAsync();
    const stocks = await promise;

    expect(stocks.map((s) => [s.ticker, s.securityType])).toEqual([
      ["069500", "etf"],
      ["005930", "stock"],
      ["100000", null],
    ]);
  });

  it("KOSPI 실패 + KOSDAQ 성공: KOSDAQ만 반환 (부분 장애 격리)", async () => {
    const fetchMock = makeFetchMock((url) => {
      if (url.includes("KOSPI")) return new Response("boom", { status: 500 });
      if (url.includes("KOSDAQ")) return jsonBody(buildListBody("KOSDAQ", 4));
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const promise = fetchAllStocks();
    await vi.runAllTimersAsync();
    const stocks = await promise;

    expect(stocks).toHaveLength(4);
    expect(stocks.every((s) => s.market === "KOSDAQ")).toBe(true);
  });

  it("양쪽 모두 실패: throw", async () => {
    const fetchMock = makeFetchMock(() => new Response("boom", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);

    const promise = fetchAllStocks();
    const settled = promise.catch((e) => e);
    await vi.runAllTimersAsync();
    const err = await settled;

    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toContain("KOSPI/KOSDAQ 모두 실패");
  });

  it("응답 shape 이상 (stocks 가 배열 아님): 부분 결과 반환 (양쪽 모두 이상 시 throw)", async () => {
    // KOSPI 만 shape 이상 → KOSPI 실패로 처리, KOSDAQ 성공 → KOSDAQ 결과만 반환
    const fetchMock = makeFetchMock((url) => {
      if (url.includes("KOSPI")) return jsonBody({ totalCount: 0, stocks: "not-an-array" });
      if (url.includes("KOSDAQ")) return jsonBody(buildListBody("KOSDAQ", 3));
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const promise = fetchAllStocks();
    await vi.runAllTimersAsync();
    const stocks = await promise;

    expect(stocks).toHaveLength(3);
    expect(stocks.every((s) => s.market === "KOSDAQ")).toBe(true);
  });
});

describe("fetchStockDailyPrice", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const ref: StockRef = { market: "KOSPI", ticker: "005930" };

  it("네트워크 예외: null 반환 (전체 배치 중단 방지)", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("network down"));
    vi.stubGlobal("fetch", fetchMock);

    const promise = fetchStockDailyPrice(ref, new Date("2025-01-02"));
    await vi.runAllTimersAsync();
    const result = await promise;

    expect(result).toBeNull();
  });

  it("빈 배열 응답: null 반환", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("[]", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchStockDailyPrice(ref, new Date("2025-01-02"));

    expect(result).toBeNull();
  });
});

describe("fetchAllStockPrices", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const DAY = new Date("2025-01-02T10:00:00+09:00");

  function refs(count: number): StockRef[] {
    return Array.from({ length: count }, (_, i) => ({
      market: "KOSPI",
      ticker: String(i).padStart(6, "0"),
    }));
  }

  function chartBody(close: number): Response {
    return jsonBody([
      {
        localDate: "20250102",
        closePrice: close,
        openPrice: close,
        highPrice: close,
        lowPrice: close,
        accumulatedTradingVolume: 1,
      },
    ]);
  }

  async function settle<T>(promise: Promise<T>): Promise<T | Error> {
    const settled = promise.catch((e: unknown) => (e instanceof Error ? e : new Error(String(e))));
    await vi.runAllTimersAsync();
    return settled;
  }

  it("counts request errors apart from days with no trade", async () => {
    const fetchMock = makeFetchMock((url) => {
      if (url.includes("/000000/")) return new Response("boom", { status: 404 });
      if (url.includes("/000001/")) return jsonBody([]);
      return chartBody(1000);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await settle(fetchAllStockPrices(refs(3), DAY));

    expect(result).toMatchObject({ total: 3, failed: 1, empty: 1 });
    expect(result instanceof Error ? [] : result.prices.map((p) => p.stockTicker)).toEqual([
      "000002",
    ]);
  });

  it("treats a market holiday (every stock empty) as no failure", async () => {
    vi.stubGlobal(
      "fetch",
      makeFetchMock(() => jsonBody([]))
    );

    const result = await settle(fetchAllStockPrices(refs(20), DAY));

    expect(result).toMatchObject({ total: 20, failed: 0, empty: 20, prices: [] });
  });

  it("stops after too many failures in a row instead of trying every stock", async () => {
    const fetchMock = makeFetchMock(() => new TypeError("network down"));
    vi.stubGlobal("fetch", fetchMock);

    const result = await settle(
      fetchAllStockPrices(refs(500), DAY, { maxConsecutiveFailures: 10, concurrency: 5 })
    );

    expect(result).toBeInstanceOf(Error);
    expect((result as Error).message).toContain("10 in a row");
    // 10 실패 = 2 묶음. 종목마다 3번(처음 + 재시도 2번) 부른다.
    expect(fetchMock).toHaveBeenCalledTimes(10 * 3);
  });

  it("keeps going when failures are scattered between successes", async () => {
    let call = 0;
    vi.stubGlobal(
      "fetch",
      makeFetchMock((url) => {
        call += 1;
        // 다섯 종목에 하나씩만 실패 — 연속 실패가 쌓이지 않는다.
        if (Number(url.match(/item\/(\d+)\//)?.[1]) % 5 === 0)
          return new Response("x", { status: 404 });
        return chartBody(1000);
      })
    );

    const result = await settle(fetchAllStockPrices(refs(50), DAY, { maxConsecutiveFailures: 3 }));

    expect(result).toMatchObject({ total: 50, failed: 10 });
    expect(call).toBe(50);
  });

  it("gives up once the deadline passes", async () => {
    vi.stubGlobal(
      "fetch",
      makeFetchMock(() => chartBody(1000))
    );

    const result = await settle(
      fetchAllStockPrices(refs(100), DAY, { concurrency: 5, deadlineMs: 1_000 })
    );

    // 묶음마다 100ms 쉬므로 1초면 열 묶음쯤에서 멈춘다.
    expect(result).toBeInstanceOf(Error);
    expect((result as Error).message).toContain("deadline");
  });
});
