import { type Database, schema } from "@seedbook/database";
import { type StockRef, stockRefKey } from "@server/lib/stock-quotes/load-quotes";
import { inArray } from "drizzle-orm";

/** 시세 한 요청에서 받는 종목 수 상한. 외부 소스 호출량을 제한한다. */
export const MAX_PRICE_ITEMS = 200;

/**
 * KRX 단축 종목 코드: 6자리, 숫자와 영문 대문자 (`005930`, 2024년부터 나온 `0001A0` 같은 코드).
 * 이 값이 네이버 실시간 시세 주소에 그대로 들어간다 (`naver-realtime.ts`).
 */
const TICKER_PATTERN = /^[0-9A-Z]{6}$/;

function isStockRefShape(it: unknown): it is StockRef {
  const ref = it as StockRef | null;
  return (
    typeof ref === "object" &&
    ref !== null &&
    typeof ref.market === "string" &&
    typeof ref.ticker === "string"
  );
}

/**
 * `POST /api/stocks/prices` 의 `items`. 모양이 틀리면(목록이 아니거나 `{ market, ticker }` 문자열이 아니면) null.
 * 종목 코드 모양이 아닌 항목은 요청 전체를 실패시키지 않고 뺀다 — 앱은 보유 종목 전부를 한 요청으로 묻고,
 * 받지 못한 종목은 "시세 없음" 으로 둔다 (옛 기기에 이상한 코드가 하나 있어도 나머지 시세는 받는다).
 */
export function parsePriceItems(items: unknown): StockRef[] | null {
  if (!Array.isArray(items) || !items.every(isStockRefShape)) return null;
  const unique = new Map<string, StockRef>();
  for (const { market, ticker } of items) {
    if (market.length > 0 && TICKER_PATTERN.test(ticker)) {
      unique.set(stockRefKey(market, ticker), { market, ticker });
    }
  }
  return [...unique.values()].slice(0, MAX_PRICE_ITEMS);
}

/**
 * 종목 표(`stock`)에 있는 종목 → 종류 ("stock" | "etf" | "etn" …, 모르면 null). key = `${market}:${ticker}`.
 * 표에 없는 종목은 외부 시세 소스에 묻지 않는다 — 소스 실패는 모든 사용자의 실시간 시세를 잠시 멈춘다.
 */
export async function loadKnownStocks(
  db: Database,
  items: readonly StockRef[]
): Promise<Map<string, string | null>> {
  if (items.length === 0) return new Map();
  const rows = await db
    .select({
      market: schema.stock.market,
      ticker: schema.stock.ticker,
      securityType: schema.stock.securityType,
    })
    .from(schema.stock)
    .where(
      inArray(
        schema.stock.ticker,
        items.map((it) => it.ticker)
      )
    );
  return new Map(rows.map((r) => [stockRefKey(r.market, r.ticker), r.securityType]));
}
