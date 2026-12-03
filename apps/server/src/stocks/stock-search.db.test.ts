import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { openTestDb } from "@test/db/test-db";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { searchStocks } from "./stock-search";

const { db, close } = openTestDb();

// Stock 은 공용 표라, 이 파일만 쓰는 시장 이름으로 넣고 끝에 지운다.
const MARKET = `TEST-${randomUUID().slice(0, 8)}`;
const OTHER_MARKET = `TEST-${randomUUID().slice(0, 8)}`;

beforeAll(async () => {
  await db.insert(schema.stock).values([
    { market: MARKET, ticker: "111111", name: "코스피양매도5%OTM ETN" },
    { market: MARKET, ticker: "222222", name: "코스피양매도50OTM ETN" },
    { market: MARKET, ticker: "333333", name: "A_B 증권" },
    { market: MARKET, ticker: "444444", name: "AXB 증권" },
    { market: MARKET, ticker: "555555", name: "삼성전자" },
    { market: MARKET, ticker: "555556", name: "삼성전자우" },
    { market: MARKET, ticker: "666666", name: "KODEX 200" },
    { market: MARKET, ticker: "666667", name: "KODEX 200선물인버스2X" },
    { market: MARKET, ticker: "666668", name: "KODEX 미국S&P500" },
    { market: MARKET, ticker: "777777", name: "가나 KODEX 200 플러스" },
    { market: MARKET, ticker: "KD200", name: "하나 코덱스" },
    { market: MARKET, ticker: "888888", name: "A\\B 증권" },
    { market: MARKET, ticker: "200", name: "이백" },
    { market: OTHER_MARKET, ticker: "999999", name: "KODEX 200" },
  ]);
});

afterAll(async () => {
  await db.delete(schema.stock).where(inArray(schema.stock.market, [MARKET, OTHER_MARKET]));
  await close();
});

const names = async (q: string, limit = 10) =>
  (await searchStocks(db, { q, market: MARKET, limit })).map((r) => r.name);

describe("searchStocks", () => {
  it("finds a % in a name as typed", async () => {
    expect(await names("5%")).toEqual(["코스피양매도5%OTM ETN"]);
  });

  it("finds a _ in a name as typed", async () => {
    expect(await names("A_B")).toEqual(["A_B 증권"]);
  });

  it("finds a \\ in a name as typed", async () => {
    expect(await names("A\\B")).toEqual(["A\\B 증권"]);
  });

  it("finds by code", async () => {
    expect(await names("2222")).toEqual(["코스피양매도50OTM ETN"]);
  });

  describe("ignores spaces", () => {
    it("finds a name with spaces from a query without them", async () => {
      expect(await names("kodex200")).toEqual([
        "KODEX 200",
        "KODEX 200선물인버스2X",
        "가나 KODEX 200 플러스",
      ]);
    });

    it("finds a name without spaces from a query with them", async () => {
      expect(await names("삼성 전자")).toEqual(["삼성전자", "삼성전자우"]);
    });

    it("finds a code from a query with spaces", async () => {
      expect(await names("55 55 55")).toEqual(["삼성전자"]);
    });
  });

  describe("order", () => {
    it("puts an exact name first, then names starting with the query, then the rest", async () => {
      expect(await names("KODEX 200")).toEqual([
        "KODEX 200",
        "KODEX 200선물인버스2X",
        "가나 KODEX 200 플러스",
      ]);
    });

    it("ranks by code too: an exact code comes first", async () => {
      expect(await names("kd200")).toEqual(["하나 코덱스"]);
      expect(await names("555556")).toEqual(["삼성전자우"]);
    });

    it("puts an exact code before names that only contain the query", async () => {
      expect(await names("200")).toEqual([
        "이백",
        "KODEX 200",
        "KODEX 200선물인버스2X",
        "가나 KODEX 200 플러스",
        "하나 코덱스",
      ]);
    });

    it("ranks a code starting with the query like a name starting with it", async () => {
      expect(await names("6666")).toEqual([
        "KODEX 200",
        "KODEX 200선물인버스2X",
        "KODEX 미국S&P500",
      ]);
    });

    it("sorts by name inside the same rank", async () => {
      expect(await names("KODEX")).toEqual([
        "KODEX 200",
        "KODEX 200선물인버스2X",
        "KODEX 미국S&P500",
        "가나 KODEX 200 플러스",
      ]);
    });
  });

  it("cuts to the limit after ordering", async () => {
    // 이름순으로 먼저 자르면 "KODEX 200" 이 남는다 — 순서 뒤에 잘라야 코드가 정확히 같은 "이백" 이 남는다.
    expect(await names("200", 1)).toEqual(["이백"]);
  });

  it("searches only the given market", async () => {
    const results = await searchStocks(db, { q: "kodex200", market: OTHER_MARKET, limit: 10 });
    expect(results.map((r) => r.ticker)).toEqual(["999999"]);
  });

  it("skips stocks that are no longer listed", async () => {
    const preferred = and(eq(schema.stock.market, MARKET), eq(schema.stock.ticker, "555556"));
    await db.update(schema.stock).set({ isActive: false }).where(preferred);
    try {
      expect(await names("삼성전자")).toEqual(["삼성전자"]);
    } finally {
      await db.update(schema.stock).set({ isActive: true }).where(preferred);
    }
  });
});
