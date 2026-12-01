import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { openTestDb } from "@test/db/test-db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadKnownStocks } from "./stock-prices";

const { db, close } = openTestDb();

// Stock 은 공용 표라, 이 파일만 쓰는 시장 이름으로 넣고 끝에 지운다.
const MARKET = `TEST-${randomUUID().slice(0, 8)}`;

beforeAll(async () => {
  await db.insert(schema.stock).values([
    { market: MARKET, ticker: "111111", name: "가", securityType: "etf" },
    { market: MARKET, ticker: "222222", name: "나", isActive: false },
  ]);
});

afterAll(async () => {
  await db.delete(schema.stock).where(eq(schema.stock.market, MARKET));
  await close();
});

describe("loadKnownStocks", () => {
  it("returns the stocks in the table with their kind, delisted ones included", async () => {
    const known = await loadKnownStocks(db, [
      { market: MARKET, ticker: "111111" },
      { market: MARKET, ticker: "222222" },
      { market: MARKET, ticker: "333333" },
    ]);

    expect(known).toEqual(
      new Map([
        [`${MARKET}:111111`, "etf"],
        [`${MARKET}:222222`, null],
      ])
    );
  });

  it("does not match a ticker under another market", async () => {
    const known = await loadKnownStocks(db, [{ market: `${MARKET}-X`, ticker: "111111" }]);

    expect(known.has(`${MARKET}-X:111111`)).toBe(false);
  });
});
