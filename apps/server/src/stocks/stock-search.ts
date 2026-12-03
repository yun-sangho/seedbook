import { type Database, schema } from "@seedbook/database";
import { type AnyColumn, and, asc, eq, ilike, or, type SQL, sql } from "drizzle-orm";

/** 검색어 최대 길이. 가장 긴 종목 이름(약 40자)보다 넉넉하다 — 이보다 길면 맞는 종목이 없다. */
export const MAX_SEARCH_QUERY_LENGTH = 100;

/**
 * 검색어를 `ilike` 에 넣을 글자로 바꾼다: 띄어쓰기를 모두 빼고 (`삼성 전자` → `삼성전자`),
 * `%`·`_`·`\` 는 글자 그대로 찾게 이스케이프한다 (`5%OTM` 같은 이름이 있다). 너무 길거나 공백뿐이면 null.
 */
export function searchTerm(q: string): string | null {
  if (q.length > MAX_SEARCH_QUERY_LENGTH) return null;
  const compact = q.replace(/\s/g, "");
  if (compact.length === 0) return null;
  return compact.replace(/[\\%_]/g, "\\$&");
}

/** 띄어쓰기를 모두 뺀 칸 값 — 검색어와 같은 방식으로 비교한다 (`KODEX 200` ↔ `kodex200`). */
const withoutSpaces = (column: AnyColumn): SQL =>
  sql`regexp_replace(${column}, '[[:space:]]', '', 'g')`;

export type StockSearchResult = { market: string; ticker: string; name: string; currency: string };

/**
 * 상장 중인 종목을 이름·코드로 찾는다. 띄어쓰기와 대소문자는 무시한다. `q` 는 앞뒤 공백을 뗀 검색어.
 * 순서: 이름이나 코드가 검색어와 같음 → 검색어로 시작 → 중간에 포함, 같은 등급 안에서는 이름순. `limit` 는 순서 뒤에 자른다.
 */
export async function searchStocks(
  db: Database,
  { q, market, limit }: { q: string; market?: string; limit: number }
): Promise<StockSearchResult[]> {
  const term = searchTerm(q);
  if (term === null) return [];

  const name = withoutSpaces(schema.stock.name);
  const ticker = withoutSpaces(schema.stock.ticker);
  const matches = (pattern: string) => or(ilike(name, pattern), ilike(ticker, pattern));

  const conditions = [eq(schema.stock.isActive, true), matches(`%${term}%`)];
  if (market) conditions.push(eq(schema.stock.market, market));

  const rank = sql`case when ${matches(term)} then 0 when ${matches(`${term}%`)} then 1 else 2 end`;

  return db
    .select({
      market: schema.stock.market,
      ticker: schema.stock.ticker,
      name: schema.stock.name,
      currency: schema.stock.currency,
    })
    .from(schema.stock)
    .where(and(...conditions))
    .orderBy(rank, asc(schema.stock.name))
    .limit(limit);
}
