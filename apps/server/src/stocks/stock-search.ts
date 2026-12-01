import { type Database, schema } from "@seedbook/database";
import { and, asc, eq, ilike, or } from "drizzle-orm";

/** 검색어 최대 길이. 가장 긴 종목 이름(약 40자)보다 넉넉하다 — 이보다 길면 맞는 종목이 없다. */
export const MAX_SEARCH_QUERY_LENGTH = 100;

/**
 * 이름·코드 어디든 검색어가 들어간 종목을 찾는 `ilike` 패턴. 검색어의 `%`·`_`·`\` 는 글자 그대로 찾는다
 * (`5%OTM` 같은 이름이 있다). 너무 긴 검색어면 null.
 */
export function searchPattern(q: string): string | null {
  if (q.length > MAX_SEARCH_QUERY_LENGTH) return null;
  return `%${q.replace(/[\\%_]/g, "\\$&")}%`;
}

export type StockSearchResult = { market: string; ticker: string; name: string; currency: string };

/** 상장 중인 종목을 이름·코드로 찾는다 (이름 순). `q` 는 앞뒤 공백을 뗀 검색어. */
export async function searchStocks(
  db: Database,
  { q, market, limit }: { q: string; market?: string; limit: number }
): Promise<StockSearchResult[]> {
  const pattern = searchPattern(q);
  if (q.length === 0 || pattern === null) return [];

  const conditions = [
    eq(schema.stock.isActive, true),
    or(ilike(schema.stock.name, pattern), ilike(schema.stock.ticker, pattern)),
  ];
  if (market) conditions.push(eq(schema.stock.market, market));

  return db
    .select({
      market: schema.stock.market,
      ticker: schema.stock.ticker,
      name: schema.stock.name,
      currency: schema.stock.currency,
    })
    .from(schema.stock)
    .where(and(...conditions))
    .orderBy(asc(schema.stock.name))
    .limit(limit);
}
