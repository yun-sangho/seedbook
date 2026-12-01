import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { openTestDb } from "@test/db/test-db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { searchStocks } from "./stock-search";

const { db, close } = openTestDb();

// Stock 은 공용 표라, 이 파일만 쓰는 시장 이름으로 넣고 끝에 지운다.
const MARKET = `TEST-${randomUUID().slice(0, 8)}`;

beforeAll(async () => {
  await db.insert(schema.stock).values([
    { market: MARKET, ticker: "111111", name: "코스피양매도5%OTM ETN" },
    { market: MARKET, ticker: "222222", name: "코스피양매도50OTM ETN" },
    { market: MARKET, ticker: "333333", name: "A_B 증권" },
    { market: MARKET, ticker: "444444", name: "AXB 증권" },
  ]);
});

afterAll(async () => {
  await db.delete(schema.stock).where(eq(schema.stock.market, MARKET));
  await close();
});

const names = async (q: string) =>
  (await searchStocks(db, { q, market: MARKET, limit: 10 })).map((r) => r.name);

describe("searchStocks", () => {
  it("finds a % in a name as typed", async () => {
    expect(await names("5%")).toEqual(["코스피양매도5%OTM ETN"]);
  });

  it("finds a _ in a name as typed", async () => {
    expect(await names("A_B")).toEqual(["A_B 증권"]);
  });

  it("finds by code", async () => {
    expect(await names("2222")).toEqual(["코스피양매도50OTM ETN"]);
  });
});
